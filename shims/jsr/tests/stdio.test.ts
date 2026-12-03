import assert from "node:assert/strict";
import { test } from "node:test";
import { makeBridge } from "../src/bridge.ts";
import { MAX_CONCURRENCY } from "../src/constants.ts";
import { type InputLine, readLines, serve } from "../src/stdio.ts";
import type { Transport } from "../src/transport.ts";
import { fakeTransport, INITIALIZE, initialized, parse, request, result, toolCall } from "./helpers.ts";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

async function* chunks(...parts: (string | Uint8Array)[]): AsyncGenerator<Uint8Array | string> {
  for (const part of parts) yield part;
}

async function collect(input: AsyncIterable<Uint8Array | string>, limit?: number): Promise<InputLine[]> {
  const lines: InputLine[] = [];
  for await (const line of readLines(input, limit)) lines.push(line);
  return lines;
}

const text = (lines: InputLine[]): (string | null)[] => lines.map((line) => line.oversized ? null : decoder.decode(line.bytes));

test("readLines splits on line breaks across chunk boundaries", async () => {
  const lines = await collect(chunks('{"a"', ":1}\n{", '"b":2}\r\n', "\n", encoder.encode('{"c":3}')));
  assert.deepEqual(text(lines), ['{"a":1}', '{"b":2}', "", '{"c":3}']);
});

test("readLines discards an oversized line and keeps reading", async () => {
  const lines = await collect(chunks("x".repeat(7), "x".repeat(7), "\nok\n", "y".repeat(40), "\nlast"), 10);
  assert.deepEqual(text(lines), [null, "ok", null, "last"]);
  assert.equal(lines[0].bytes.byteLength, 0, "nothing of the oversized line is kept");
});

test("readLines accepts a line of exactly the limit, with or without a carriage return", async () => {
  assert.deepEqual(text(await collect(chunks("1234567890\n"), 10)), ["1234567890"]);
  assert.deepEqual(text(await collect(chunks("1234567890\r\n"), 10)), ["1234567890"]);
  assert.deepEqual(text(await collect(chunks("12345678901\n"), 10)), [null]);
  assert.deepEqual(text(await collect(chunks("12345678901\r\n"), 10)), [null]);
});

test("readLines yields nothing for empty input and keeps multi-byte characters intact", async () => {
  assert.deepEqual(await collect(chunks()), []);
  const bytes = encoder.encode('{"s":"é€"}\n');
  const lines = await collect(chunks(bytes.subarray(0, 7), bytes.subarray(7)));
  assert.deepEqual(text(lines), ['{"s":"é€"}']);
});

async function run(input: string[], transport: Transport): Promise<{ lines: string[]; logs: string[] }> {
  const lines: string[] = [];
  const logs: string[] = [];
  await serve({
    input: chunks(...input),
    write: (line) => (lines.push(line), Promise.resolve()),
    transport,
    log: (line) => logs.push(line),
    env: () => undefined,
  });
  return { lines, logs };
}

test("serve writes one JSON line per response, in order, and nothing else", async () => {
  const { transport, requests } = fakeTransport([initialized(), { status: 202 }, result(2, {}), result(3, { tools: [] })]);
  const { lines, logs } = await run(
    [INITIALIZE + "\n", '{"jsonrpc":"2.0","method":"notifications/initialized"}\n\n', request(2, "ping") + "\r\n", "garbage\n", request(3, "tools/list", {})],
    transport,
  );
  assert.equal(lines.length, 4);
  for (const line of lines) assert.equal(line.includes("\n"), false);
  assert.deepEqual(lines.map((line) => parse(line).id), [1, 2, null, 3]);
  assert.equal(parse(lines[2]).error.code, -32700);
  assert.equal(requests.length, 4);
  assert.deepEqual(logs, []);
});

test("serve reports an oversized line without sending it", async () => {
  const { transport, requests } = fakeTransport([result(2, {})]);
  const { lines } = await run(["x".repeat(1_048_600) + "\n", request(2, "ping") + "\n"], transport);
  assert.equal(parse(lines[0]).error.message, "Request too large.");
  assert.equal(parse(lines[1]).id, 2);
  assert.equal(requests.length, 1);
});

test("serve runs tool calls concurrently up to the limit and answers all of them", async () => {
  let inFlight = 0;
  let peak = 0;
  const transport: Transport = async (req) => {
    const message = JSON.parse(decoder.decode(req.body));
    inFlight++;
    peak = Math.max(peak, inFlight);
    await new Promise((resolve) => setTimeout(resolve, 5));
    inFlight--;
    return { status: 200, contentType: "application/json", body: encoder.encode(JSON.stringify({ jsonrpc: "2.0", id: message.id, result: { content: [] } })) };
  };
  const calls = Array.from({ length: 12 }, (_, index) => toolCall(index + 10) + "\n");
  const { lines } = await run(calls, transport);
  assert.equal(lines.length, 12);
  assert.deepEqual(lines.map((line) => parse(line).id).sort((a, b) => a - b), calls.map((_, index) => index + 10));
  assert.equal(peak, MAX_CONCURRENCY);
});

test("serve finishes in-flight tool calls before a new initialize", async () => {
  const order: string[] = [];
  const transport: Transport = async (req) => {
    const message = JSON.parse(decoder.decode(req.body));
    if (message.method === "tools/call") await new Promise((resolve) => setTimeout(resolve, 10));
    order.push(message.method);
    const value = message.method === "initialize" ? { protocolVersion: "2025-11-25" } : {};
    return { status: 200, contentType: "application/json", body: encoder.encode(JSON.stringify({ jsonrpc: "2.0", id: message.id, result: value })) };
  };
  await run([toolCall(5) + "\n" + INITIALIZE + "\n"], transport);
  assert.deepEqual(order, ["tools/call", "initialize"]);
});

test("serve ends the server session when the input closes", async () => {
  const { transport, requests } = fakeTransport([initialized("sess-1"), {}]);
  await run([INITIALIZE + "\n"], transport);
  assert.equal(requests[1].method, "DELETE");
  assert.equal(requests[1].sessionId, "sess-1");
});

test("serve stops writing quietly when the client has gone away", async () => {
  const { transport } = fakeTransport([result(2, {}), result(3, {})]);
  let writes = 0;
  await serve({
    input: chunks(request(2, "ping") + "\n", request(3, "ping") + "\n"),
    write: () => (writes++, Promise.reject(new Error("EPIPE"))),
    bridge: makeBridge({ transport }),
    log: () => {},
  });
  assert.equal(writes, 1);
});

test("serve turns an internal failure into a JSON-RPC error instead of crashing", async () => {
  const lines: string[] = [];
  const logs: string[] = [];
  const broken = makeBridge({ transport: fakeTransport([]).transport });
  broken.handle = () => Promise.reject(new Error("boom"));
  await serve({
    input: chunks(request(2, "ping") + "\n"),
    write: (line) => (lines.push(line), Promise.resolve()),
    bridge: broken,
    log: (line) => logs.push(line),
  });
  assert.equal(parse(lines[0]).error.message, "Internal transport error.");
  assert.deepEqual(logs, ["internal error while handling a message"]);
});
