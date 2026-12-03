import assert from "node:assert/strict";
import { test } from "node:test";
import { authorizedAmount, makeBridge, parseEventStream } from "../src/bridge.ts";
import { MAX_REQUEST_BYTES, SIGNED_DEADLINE_MS, UNSIGNED_DEADLINE_MS } from "../src/constants.ts";
import { type Transport, TransportError } from "../src/transport.ts";
import { CHALLENGE, envOf, fakeTransport, INITIALIZE, initialized, json, parse, payment, type Reply, request, result, toolCall } from "./helpers.ts";

const encoder = new TextEncoder();
const noSleep = (): Promise<void> => Promise.resolve();

test("malformed input is answered locally and never sent", async () => {
  const { transport, requests } = fakeTransport([]);
  const bridge = makeBridge({ transport });
  assert.equal(parse(await bridge.handle("bad")).error.code, -32700);
  assert.equal(parse(await bridge.handle(new Uint8Array([0xff, 0xfe]))).error.code, -32700);
  assert.equal(parse(await bridge.handle('{"jsonrpc":"2.0","id":1,"method":"ping","x":NaN}')).error.code, -32700);
  assert.equal(parse(await bridge.handle("[]")).error.code, -32600);
  assert.equal(parse(await bridge.handle('[{"jsonrpc":"2.0","id":1,"method":"ping"}]')).error.message, "Batch requests are not supported.");
  assert.equal(parse(await bridge.handle('"text"')).error.code, -32600);
  assert.equal(parse(await bridge.handle('{"jsonrpc":"1.0","id":7,"method":"ping"}')).id, 7);
  assert.equal(parse(await bridge.handle('{"jsonrpc":"2.0","id":1.5,"method":"ping"}')).error.code, -32600);
  assert.equal(parse(await bridge.handle('{"jsonrpc":"2.0","id":{},"method":"ping"}')).id, null);
  assert.equal(parse(await bridge.handle('{"jsonrpc":"2.0","id":3}')).error.code, -32600);
  assert.equal(parse(await bridge.handle('{"jsonrpc":"2.0","id":3,"result":1,"error":{}}')).error.code, -32600);
  assert.equal(requests.length, 0);
});

test("an oversized message is refused before any network use", async () => {
  const { transport, requests } = fakeTransport([]);
  const bridge = makeBridge({ transport });
  const big = request(1, "ping", { pad: "x".repeat(MAX_REQUEST_BYTES) });
  const reply = parse(await bridge.handle(big));
  assert.equal(reply.error.code, -32600);
  assert.equal(reply.error.message, "Request too large.");
  assert.equal(requests.length, 0);
});

test("initialize negotiates the version and session, later requests carry both", async () => {
  const { transport, requests } = fakeTransport([initialized("sess-1"), { status: 202 }, result(2, { tools: [] })]);
  const bridge = makeBridge({ transport });
  const reply = parse(await bridge.handle(INITIALIZE));
  assert.equal(reply.result.protocolVersion, "2025-11-25");
  assert.equal(requests[0].sessionId, undefined);
  assert.equal(requests[0].protocolVersion, undefined);
  assert.deepEqual(bridge.state(), { protocolVersion: "2025-11-25", sessionId: "sess-1" });
  assert.equal(await bridge.handle('{"jsonrpc":"2.0","method":"notifications/initialized"}'), null);
  await bridge.handle(request(2, "tools/list", {}));
  for (const later of requests.slice(1)) {
    assert.equal(later.sessionId, "sess-1");
    assert.equal(later.protocolVersion, "2025-11-25");
    assert.equal(later.deadlineMs, UNSIGNED_DEADLINE_MS);
  }
});

test("a second initialize starts a new session lifecycle", async () => {
  const { transport, requests } = fakeTransport([initialized("first"), initialized("second"), result(2, {})]);
  const bridge = makeBridge({ transport });
  await bridge.handle(INITIALIZE);
  await bridge.handle(INITIALIZE);
  assert.equal(requests[1].sessionId, undefined, "the old session is not sent with a new initialize");
  await bridge.handle(request(2, "ping"));
  assert.equal(requests[2].sessionId, "second");
});

test("an unusable session header or protocol version is not adopted", async () => {
  const { transport } = fakeTransport([result(1, { protocolVersion: "latest" }, { sessionId: "has space" })]);
  const bridge = makeBridge({ transport });
  await bridge.handle(INITIALIZE);
  assert.deepEqual(bridge.state(), { protocolVersion: undefined, sessionId: undefined });
});

test("responses pass through unchanged on a single line", async () => {
  const body = '{"jsonrpc":"2.0",\n "id":2,\r\n "result":{"tools":[{"name":"a","x":1.50}],"big":12345678901234567890}}\n';
  const { transport } = fakeTransport([{ body: encoder.encode(body) }]);
  const line = await makeBridge({ transport }).handle(request(2, "tools/list", {}));
  assert.equal(line, '{"jsonrpc":"2.0",  "id":2,  "result":{"tools":[{"name":"a","x":1.50}],"big":12345678901234567890}}');
});

test("the request body reaches the server byte for byte", async () => {
  const { transport, bodies } = fakeTransport([result(9, { content: [] })]);
  const raw = '{"jsonrpc":"2.0","id":9,"method":"tools/call","params":{"name":"t","arguments":{"n":1.0,"s":"é"}}}';
  await makeBridge({ transport }).handle(raw);
  assert.equal(bodies()[0], raw);
});

test("notifications and client responses produce no output", async () => {
  const { transport, requests } = fakeTransport([{ status: 202 }, { status: 202 }, new TransportError("network", "down"), { status: 500 }]);
  const logs: string[] = [];
  const bridge = makeBridge({ transport, log: (line) => logs.push(line) });
  assert.equal(await bridge.handle('{"jsonrpc":"2.0","method":"notifications/cancelled","params":{"requestId":4}}'), null);
  assert.equal(await bridge.handle('{"jsonrpc":"2.0","id":"srv-1","result":{}}'), null);
  assert.equal(await bridge.handle('{"jsonrpc":"2.0","method":"notifications/progress"}'), null);
  assert.equal(await bridge.handle('{"jsonrpc":"2.0","method":"notifications/progress"}'), null);
  assert.equal(requests.length, 4);
  assert.deepEqual(logs, ["notification not delivered (network)", "notification answered HTTP 500"]);
});

test("an unsigned call gets the server's quote plus onboarding guidance", async () => {
  const original = { isError: true, content: [{ type: "text", text: JSON.stringify(CHALLENGE) }], structuredContent: CHALLENGE, _meta: { keep: 1 } };
  const { transport, requests } = fakeTransport([result(4, original)]);
  const reply = parse(await makeBridge({ transport, env: envOf() }).handle(toolCall(4)));
  assert.equal(requests.length, 1);
  assert.equal(reply.result.isError, true);
  assert.deepEqual(reply.result.structuredContent, CHALLENGE, "the challenge is preserved exactly");
  assert.deepEqual(reply.result.content[0], original.content[0], "the server's own content comes first");
  assert.equal(reply.result.content.length, 2);
  assert.match(reply.result.content[1].text, /costs 0\.005 USDC per call/);
  assert.match(reply.result.content[1].text, /Tell the person who runs you:/);
  assert.equal(reply.result._meta.keep, 1);
  const onboarding = reply.result._meta["igneos/onboarding"];
  assert.equal(onboarding.code, "X402_PAYMENT_REQUIRED");
  assert.equal(onboarding.stage, "payment_required");
  assert.equal(onboarding.quotedPriceUSDC, "0.005");
  assert.equal(onboarding.chargedByThisTransport, false);
  assert.equal(onboarding.automaticSigning, false);
  assert.equal(onboarding.options.length, 2);
  assert.equal(onboarding.docs, "https://igneos.systems/");
});

test("an HTTP 402 with a PAYMENT-REQUIRED header becomes a guided tool result", async () => {
  const header = btoa(JSON.stringify(CHALLENGE));
  const { transport } = fakeTransport([{ status: 402, paymentRequired: header, body: encoder.encode("{}") }]);
  const reply = parse(await makeBridge({ transport, env: envOf() }).handle(toolCall(5)));
  assert.equal(reply.id, 5);
  assert.equal(reply.result.isError, true);
  assert.deepEqual(reply.result.structuredContent, CHALLENGE);
  assert.equal(reply.result._meta["igneos/onboarding"].quotedPriceUSDC, "0.005");
});

test("an HTTP 402 whose body is the challenge is also understood", async () => {
  const { transport } = fakeTransport([json(CHALLENGE, { status: 402 })]);
  const reply = parse(await makeBridge({ transport, env: envOf() }).handle(toolCall(5)));
  assert.deepEqual(reply.result.structuredContent, CHALLENGE);
});

test("IGNEOS_ONBOARDING=off passes the challenge through untouched", async () => {
  const original = { isError: true, content: [{ type: "text", text: "pay" }], structuredContent: CHALLENGE };
  const text = JSON.stringify({ jsonrpc: "2.0", id: 4, result: original });
  const { transport } = fakeTransport([{ body: encoder.encode(text) }, { status: 402, paymentRequired: btoa(JSON.stringify(CHALLENGE)) }]);
  const bridge = makeBridge({ transport, env: envOf({ IGNEOS_ONBOARDING: "off" }) });
  assert.equal(await bridge.handle(toolCall(4)), text);
  const bare = parse(await bridge.handle(toolCall(6)));
  assert.deepEqual(bare.result.structuredContent, CHALLENGE);
  assert.equal(bare.result._meta, undefined);
});

test("a tool error that is not a payment challenge is left alone", async () => {
  const text = JSON.stringify({ jsonrpc: "2.0", id: 4, result: { isError: true, content: [{ type: "text", text: "bad input" }] } });
  const { transport } = fakeTransport([{ body: encoder.encode(text) }]);
  assert.equal(await makeBridge({ transport, env: envOf() }).handle(toolCall(4)), text);
});

test("a signed call is forwarded once, unchanged, and its receipt comes back unchanged", async () => {
  const receipt = { success: true, transaction: "0x" + "cd".repeat(32), network: "eip155:8453", payer: "0x" + "11".repeat(20) };
  const text = JSON.stringify({ jsonrpc: "2.0", id: 7, result: { content: [{ type: "text", text: "{}" }], _meta: { "x402/payment-response": receipt } } });
  const { transport, requests, bodies } = fakeTransport([{ body: encoder.encode(text) }]);
  const call = toolCall(7, payment("5000"));
  const line = await makeBridge({ transport, env: envOf({ IGNEOS_MAX_PRICE_USDC: "0.005" }) }).handle(call);
  assert.equal(line, text);
  assert.equal(bodies()[0], call);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].deadlineMs, SIGNED_DEADLINE_MS);
});

test("a signed call is never retried, whatever goes wrong", async () => {
  const failures = [
    { status: 503, retryAfter: "1" },
    { status: 500 },
    new TransportError("timeout", "slow"),
    new TransportError("network", "down"),
    { body: encoder.encode("not json") },
    { body: encoder.encode(JSON.stringify({ jsonrpc: "2.0", id: 999, result: {} })) },
    { contentType: "text/html", body: encoder.encode("<html>") },
  ];
  for (const failure of failures) {
    const { transport, requests } = fakeTransport([failure]);
    let slept = 0;
    const bridge = makeBridge({ transport, sleep: () => (slept++, Promise.resolve()) });
    const reply = parse(await bridge.handle(toolCall(8, payment("5000"))));
    assert.equal(requests.length, 1, "exactly one attempt");
    assert.equal(slept, 0);
    assert.equal(reply.error.code, -32000);
    assert.match(reply.error.message, /^Payment outcome unknown\./);
    assert.equal(reply.error.data.signedOutcomeUnknown, true);
  }
});

test("a refused signed payment is explained without another attempt", async () => {
  const refused = { ...CHALLENGE, error: "insufficient_funds" };
  const { transport, requests } = fakeTransport([result(8, { isError: true, content: [], structuredContent: refused })]);
  const reply = parse(await makeBridge({ transport, env: envOf({ IGNEOS_PAYER_KEY: "set" }) }).handle(toolCall(8, payment("5000"))));
  assert.equal(requests.length, 1);
  const onboarding = reply.result._meta["igneos/onboarding"];
  assert.equal(onboarding.stage, "payment_not_accepted");
  assert.equal(onboarding.serverReason, "insufficient_funds");
  assert.equal(onboarding.wallet.payerKeyConfigured, true);
  assert.match(reply.result.content[0].text, /was not accepted \(insufficient_funds\)/);
});

test("the spending ceiling stops a signed call before it is sent", async () => {
  const cases: [Record<string, string>, Record<string, unknown> | string, (reply: Reply) => void][] = [
    [{ IGNEOS_MAX_PRICE_USDC: "0.004" }, payment("5000"), (reply) => {
      assert.equal(reply.result.isError, true);
      assert.deepEqual(reply.result.structuredContent, { error: "over_spending_ceiling", sent: false, authorizedAtomic: "5000", ceilingUSDC: "0.004" });
      assert.equal(reply.result._meta["igneos/onboarding"].stage, "over_spending_ceiling");
    }],
    [{ IGNEOS_MAX_PRICE_USDC: "five cents" }, payment("5000"), (reply) => {
      assert.equal(reply.error.data.reason, "invalid_spending_ceiling");
      assert.equal(reply.error.data.sent, false);
    }],
    [{ IGNEOS_MAX_PRICE_USDC: "1" }, { x402Version: 2, payload: { transaction: "AAAA" } }, (reply) => {
      assert.equal(reply.error.data.reason, "unreadable_payment_amount");
      assert.equal(reply.error.data.sent, false);
    }],
    // The authorization value counts even when the accepted amount looks smaller.
    [{ IGNEOS_MAX_PRICE_USDC: "0.005" }, { accepted: { amount: "1" }, payload: { authorization: { value: "900000" } } }, (reply) => {
      assert.equal(reply.result.structuredContent.authorizedAtomic, "900000");
    }],
    [{ IGNEOS_MAX_PRICE_USDC: "0.004" }, btoa(JSON.stringify(payment("5000"))), (reply) => {
      assert.equal(reply.result.structuredContent.error, "over_spending_ceiling");
    }],
  ];
  for (const [env, signed, check] of cases) {
    const { transport, requests } = fakeTransport([]);
    check(parse(await makeBridge({ transport, env: envOf(env) }).handle(toolCall(9, signed))));
    assert.equal(requests.length, 0, "nothing was sent");
  }
});

test("a signed call at or under the ceiling is sent; without a ceiling it is forwarded as is", async () => {
  for (const env of [{ IGNEOS_MAX_PRICE_USDC: "0.005" }, { IGNEOS_MAX_PRICE_USDC: " 0.05 " }, {}]) {
    const { transport, requests } = fakeTransport([result(9, { content: [] })]);
    await makeBridge({ transport, env: envOf(env as Record<string, string>) }).handle(toolCall(9, payment("5000")));
    assert.equal(requests.length, 1);
  }
});

test("authorizedAmount reads V2, V1 and base64 payments", () => {
  assert.equal(authorizedAmount(payment("2000")), 2000n);
  assert.equal(authorizedAmount({ x402Version: 1, payload: { authorization: { value: "7" } } }), 7n);
  assert.equal(authorizedAmount({ accepted: { maxAmountRequired: "30" } }), 30n);
  assert.equal(authorizedAmount(btoa(JSON.stringify(payment("42")))), 42n);
  assert.equal(authorizedAmount("not-base64-json"), null);
  assert.equal(authorizedAmount({ accepted: { amount: 5 } }), null);
  assert.equal(authorizedAmount({ accepted: { amount: "-5" } }), null);
  assert.equal(authorizedAmount(null), null);
});

test("discovery requests are retried with exponential backoff and then succeed", async () => {
  const { transport, requests } = fakeTransport([{ status: 503 }, new TransportError("network", "reset"), result(2, { tools: [] })]);
  const delays: number[] = [];
  const logs: string[] = [];
  const bridge = makeBridge({ transport, sleep: (ms) => (delays.push(ms), Promise.resolve()), random: () => 1, log: (line) => logs.push(line) });
  const reply = parse(await bridge.handle(request(2, "tools/list", {})));
  assert.deepEqual(reply.result, { tools: [] });
  assert.equal(requests.length, 3);
  assert.deepEqual(delays, [250, 500]);
  assert.deepEqual(logs, ["retrying tools/list after HTTP 503", "retrying tools/list after network failure"]);
});

test("retry delays use jitter, honour Retry-After and stay under the cap", async () => {
  const run = async (random: number, retryAfter?: string): Promise<number[]> => {
    const { transport } = fakeTransport([{ status: 429, retryAfter }, { status: 429, retryAfter }, { status: 429, retryAfter }]);
    const delays: number[] = [];
    await makeBridge({ transport, sleep: (ms) => (delays.push(ms), Promise.resolve()), random: () => random }).handle(request(2, "ping"));
    return delays;
  };
  assert.deepEqual(await run(0), [125, 250]);
  assert.deepEqual(await run(0.5), [188, 375]);
  assert.deepEqual(await run(0, "2"), [2000, 2000]);
  assert.deepEqual(await run(0, "600"), [4000, 4000]);
  assert.deepEqual(await run(0, "soon"), [125, 250]);
});

test("after the last attempt the failure is reported as retryable", async () => {
  const { transport, requests } = fakeTransport([{ status: 503 }, { status: 503 }, { status: 503 }]);
  const reply = parse(await makeBridge({ transport, sleep: noSleep }).handle(request(2, "tools/list", {})));
  assert.equal(requests.length, 3);
  assert.deepEqual(reply.error.data, { reason: "http_status", httpStatus: 503, retryable: true });
});

test("an unsigned tool call and unknown methods are not retried", async () => {
  for (const line of [toolCall(3), request(3, "resources/read", { uri: "x" })]) {
    const { transport, requests } = fakeTransport([{ status: 503 }]);
    const reply = parse(await makeBridge({ transport, sleep: noSleep }).handle(line));
    assert.equal(requests.length, 1);
    assert.equal(reply.error.data.retryable, true);
  }
});

test("redirects, oversized responses and blocked network access are final", async () => {
  for (const reason of ["redirect", "oversize", "permission"]) {
    const { transport, requests } = fakeTransport([new TransportError(reason, reason)]);
    const reply = parse(await makeBridge({ transport, sleep: noSleep }).handle(request(2, "tools/list", {})));
    assert.equal(requests.length, 1, `${reason} is not retried`);
    assert.equal(reply.error.data.reason, reason);
    assert.equal(reply.error.data.retryable, false);
  }
  const { transport } = fakeTransport([new TransportError("permission", "blocked")]);
  const signed = parse(await makeBridge({ transport }).handle(toolCall(4, payment("5000"))));
  assert.deepEqual(signed.error.data, { reason: "permission", sent: false, retryable: false });
});

test("an expired session is renewed once and the unsigned request is repeated", async () => {
  const { transport, requests, bodies } = fakeTransport([
    initialized("old"),
    { status: 404 }, // tools/list with the old session
    initialized("new"), // replayed initialize
    { status: 202 }, // notifications/initialized for the new session
    result(2, { tools: [] }),
  ]);
  const logs: string[] = [];
  const bridge = makeBridge({ transport, log: (line) => logs.push(line) });
  await bridge.handle(INITIALIZE);
  const reply = parse(await bridge.handle(request(2, "tools/list", {})));
  assert.deepEqual(reply.result, { tools: [] });
  assert.equal(requests[1].sessionId, "old");
  assert.equal(bodies()[2], INITIALIZE);
  assert.equal(requests[2].sessionId, undefined);
  assert.equal(bodies()[3], '{"jsonrpc":"2.0","method":"notifications/initialized"}');
  assert.equal(requests[3].sessionId, "new");
  assert.equal(requests[4].sessionId, "new");
  assert.equal(bridge.state().sessionId, "new");
  assert.deepEqual(logs, ["the server session expired; starting a new one"]);
});

test("concurrent requests on an expired session share one renewal", async () => {
  let initializes = 0;
  const base = { status: 200, contentType: "application/json", body: new Uint8Array(0) };
  const transport: Transport = (req) => {
    const message = JSON.parse(new TextDecoder().decode(req.body));
    if (message.method === "initialize") {
      initializes++;
      return Promise.resolve({ ...base, ...initialized(initializes === 1 ? "old" : "new") });
    }
    if (message.method === "notifications/initialized") return Promise.resolve({ ...base, status: 202 });
    if (req.sessionId === "old") return Promise.resolve({ ...base, status: 404 });
    return Promise.resolve({ ...base, ...result(message.id, { ok: req.sessionId }) });
  };
  const bridge = makeBridge({ transport });
  await bridge.handle(INITIALIZE);
  const replies = await Promise.all([2, 3, 4].map((id) => bridge.handle(request(id, "tools/list", {}))));
  for (const reply of replies) assert.deepEqual(parse(reply).result, { ok: "new" });
  assert.equal(initializes, 2, "one original handshake and exactly one renewal");
});

test("a signed call on an expired session is not repeated", async () => {
  const { transport, requests } = fakeTransport([initialized("old"), { status: 404 }, initialized("new"), { status: 202 }]);
  const bridge = makeBridge({ transport });
  await bridge.handle(INITIALIZE);
  const reply = parse(await bridge.handle(toolCall(5, payment("5000"))));
  assert.deepEqual(reply.error.data, { reason: "session_expired", signedOutcomeUnknown: true });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(requests.filter((r) => new TextDecoder().decode(r.body).includes("tools/call")).length, 1);
  assert.equal(bridge.state().sessionId, "new", "the session is renewed in the background for later requests");
});

test("when renewal fails the client is told to initialize again", async () => {
  const { transport } = fakeTransport([initialized("old"), { status: 404 }, { status: 500 }, { status: 500 }, { status: 500 }]);
  const bridge = makeBridge({ transport, sleep: noSleep });
  await bridge.handle(INITIALIZE);
  const reply = parse(await bridge.handle(request(2, "tools/list", {})));
  assert.deepEqual(reply.error.data, { reason: "session_expired", retryable: true });
  assert.equal(bridge.state().sessionId, undefined);
});

test("a 404 without a session is an ordinary error", async () => {
  const { transport, requests } = fakeTransport([{ status: 404 }]);
  const reply = parse(await makeBridge({ transport }).handle(request(2, "resources/read", {})));
  assert.equal(requests.length, 1);
  assert.deepEqual(reply.error.data, { reason: "http_status", httpStatus: 404, retryable: false });
});

test("event-stream responses deliver server messages first, then the reply", async () => {
  const stream = [
    "event: message",
    'data: {"jsonrpc":"2.0","method":"notifications/progress","params":{"progress":1}}',
    "",
    ": keep-alive",
    "",
    "event: message",
    'data: {"jsonrpc":"2.0","id":4,',
    'data: "result":{"content":[]}}',
    "",
    "",
  ].join("\r\n");
  const { transport } = fakeTransport([{ contentType: "text/event-stream; charset=utf-8", body: encoder.encode(stream) }]);
  const extra: string[] = [];
  const line = await makeBridge({ transport }).handle(toolCall(4), (message) => extra.push(message));
  assert.deepEqual(extra, ['{"jsonrpc":"2.0","method":"notifications/progress","params":{"progress":1}}']);
  assert.deepEqual(parse(line), { jsonrpc: "2.0", id: 4, result: { content: [] } });
});

test("parseEventStream ignores comments, other fields and broken data", () => {
  assert.deepEqual(parseEventStream('id: 1\nretry: 5\ndata:{"a":1}\n\ndata: nope\n\n: note\n\ndata: {"b":2}'), [{ a: 1 }, { b: 2 }]);
});

test("a reply with the wrong id, version or shape is refused", async () => {
  const wrong = [
    { jsonrpc: "2.0", id: 99, result: {} },
    { jsonrpc: "1.0", id: 2, result: {} },
    { jsonrpc: "2.0", id: 2 },
    { jsonrpc: "2.0", id: 2, result: {}, error: {} },
    [],
  ];
  for (const body of wrong) {
    const { transport } = fakeTransport([json(body)]);
    const reply = parse(await makeBridge({ transport }).handle(request(2, "resources/read", {})));
    assert.deepEqual(reply.error.data, { reason: "invalid_response", retryable: false });
  }
  const { transport } = fakeTransport([{ contentType: "text/plain", body: encoder.encode(JSON.stringify({ jsonrpc: "2.0", id: 2, result: {} })) }]);
  assert.equal(parse(await makeBridge({ transport }).handle(request(2, "resources/read", {}))).error.data.reason, "invalid_response");
});

test("close ends the session once and never throws", async () => {
  const { transport, requests } = fakeTransport([initialized("sess-9"), new TransportError("network", "gone")]);
  const bridge = makeBridge({ transport });
  await bridge.handle(INITIALIZE);
  await bridge.close();
  await bridge.close();
  assert.equal(requests.length, 2);
  assert.equal(requests[1].method, "DELETE");
  assert.equal(requests[1].sessionId, "sess-9");
  assert.equal(requests[1].body.byteLength, 0);
  const none = fakeTransport([]);
  await makeBridge({ transport: none.transport }).close();
  assert.equal(none.requests.length, 0, "no session, nothing to end");
});

test("classify schedules initialize as a barrier and tool calls as concurrent work", () => {
  const bridge = makeBridge({ transport: fakeTransport([]).transport });
  assert.equal(bridge.classify(INITIALIZE), "barrier");
  assert.equal(bridge.classify(toolCall(1)), "tool");
  assert.equal(bridge.classify('{"jsonrpc":"2.0","method":"tools/call","params":{}}'), "ordered");
  assert.equal(bridge.classify(request(2, "tools/list", {})), "ordered");
  assert.equal(bridge.classify("bad"), "ordered");
});
