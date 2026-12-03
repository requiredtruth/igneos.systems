import assert from "node:assert/strict";
import { test } from "node:test";
import { ENDPOINT, MAX_RESPONSE_BYTES, VERSION } from "../src/constants.ts";
import { createHttpTransport, type FetchLike, TransportError, userAgent } from "../src/transport.ts";

const encoder = new TextEncoder();
const body = encoder.encode('{"jsonrpc":"2.0","id":1,"method":"ping"}');

function recorder(
  respond: (input: string, init: RequestInit) => Response | Promise<Response>,
): { fetch: FetchLike; calls: { input: string; init: RequestInit }[] } {
  const calls: { input: string; init: RequestInit }[] = [];
  return { calls, fetch: async (input, init) => (calls.push({ input, init }), await respond(input, init)) };
}

async function reasonOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    assert.ok(error instanceof TransportError);
    return error.reason;
  }
  throw new Error("expected a transport failure");
}

test("every request goes to the fixed endpoint with redirects disabled", async () => {
  const { fetch, calls } = recorder(() =>
    new Response('{"ok":true}', {
      status: 200,
      headers: { "Content-Type": "Application/JSON; charset=utf-8", "Mcp-Session-Id": "s1", "Retry-After": "3", "PAYMENT-REQUIRED": "abc" },
    })
  );
  const transport = createHttpTransport(fetch);
  const response = await transport({ method: "POST", body, protocolVersion: "2025-11-25", sessionId: "s0", deadlineMs: 1000 });
  assert.equal(calls[0].input, ENDPOINT);
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.redirect, "manual");
  assert.deepEqual(calls[0].init.headers, {
    "Accept": "application/json, text/event-stream",
    "User-Agent": userAgent(),
    "Content-Type": "application/json",
    "MCP-Protocol-Version": "2025-11-25",
    "Mcp-Session-Id": "s0",
  });
  assert.equal(calls[0].init.body, body);
  assert.deepEqual(response, {
    status: 200,
    contentType: "application/json; charset=utf-8",
    body: encoder.encode('{"ok":true}'),
    sessionId: "s1",
    paymentRequired: "abc",
    retryAfter: "3",
  });
  await transport({ method: "DELETE", body: new Uint8Array(0), sessionId: "s1", deadlineMs: 1000 });
  assert.equal(calls[1].input, ENDPOINT);
  assert.equal(calls[1].init.body, undefined);
  assert.deepEqual(calls[1].init.headers, { "Accept": "application/json, text/event-stream", "User-Agent": userAgent(), "Mcp-Session-Id": "s1" });
});

test("the user agent names the package and runtime only", () => {
  assert.match(userAgent(), new RegExp(`^igneos-mcp-jsr/${VERSION.replaceAll(".", "\\.")} \\((deno|node|bun)/[0-9][^ )]*\\)$`));
});

test("a redirect is refused and never followed", async () => {
  for (const status of [301, 302, 307, 308]) {
    const { fetch, calls } = recorder(() => new Response(null, { status, headers: { Location: "https://example.com/" } }));
    assert.equal(await reasonOf(createHttpTransport(fetch)({ method: "POST", body, deadlineMs: 1000 })), "redirect");
    assert.equal(calls.length, 1);
  }
});

test("a response larger than the limit is abandoned", async () => {
  const chunk = new Uint8Array(1_048_576);
  let sent = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      sent++;
      controller.enqueue(chunk);
    },
  });
  const { fetch } = recorder(() => new Response(stream, { status: 200 }));
  assert.equal(await reasonOf(createHttpTransport(fetch)({ method: "POST", body, deadlineMs: 5000 })), "oversize");
  assert.ok(sent <= MAX_RESPONSE_BYTES / chunk.byteLength + 3, "reading stops soon after the limit");
});

test("a slow endpoint hits the deadline", async () => {
  const { fetch } = recorder((_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    })
  );
  assert.equal(await reasonOf(createHttpTransport(fetch)({ method: "POST", body, deadlineMs: 10 })), "timeout");
});

test("connection failures and blocked permissions are told apart", async () => {
  const network = recorder(() => Promise.reject(new TypeError("fetch failed")));
  assert.equal(await reasonOf(createHttpTransport(network.fetch)({ method: "POST", body, deadlineMs: 1000 })), "network");
  const denied = new Error("Requires net access");
  denied.name = "NotCapable";
  const blocked = recorder(() => Promise.reject(denied));
  assert.equal(await reasonOf(createHttpTransport(blocked.fetch)({ method: "POST", body, deadlineMs: 1000 })), "permission");
});

test("an empty body and missing headers are handled", async () => {
  const { fetch } = recorder(() => new Response(null, { status: 202 }));
  const response = await createHttpTransport(fetch)({ method: "POST", body, deadlineMs: 1000 });
  assert.equal(response.status, 202);
  assert.equal(response.body.byteLength, 0);
  assert.equal(response.contentType, "");
  assert.equal(response.sessionId, undefined);
});
