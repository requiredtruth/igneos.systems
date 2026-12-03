// Shared fixtures for the offline tests. Nothing here touches the network.

import type { EnvReader } from "../src/onboarding.ts";
import type { Transport, TransportRequest, TransportResponse } from "../src/transport.ts";

/** One scripted answer: a response, a failure, or a function that decides. */
export type Step =
  | Partial<TransportResponse>
  | Error
  | ((request: TransportRequest) => Partial<TransportResponse> | Error | Promise<Partial<TransportResponse> | Error>);

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** A transport that answers from a script and records every request. */
export function fakeTransport(script: Step[]): { transport: Transport; requests: TransportRequest[]; bodies: () => string[] } {
  const requests: TransportRequest[] = [];
  const transport: Transport = async (request) => {
    requests.push(request);
    const step = script.shift();
    if (step === undefined) throw new Error(`unexpected request ${requests.length}`);
    const value = typeof step === "function" ? await step(request) : step;
    if (value instanceof Error) throw value;
    return { status: 200, contentType: "application/json", body: new Uint8Array(0), ...value };
  };
  return { transport, requests, bodies: () => requests.map((r) => decoder.decode(r.body)) };
}

/** A JSON response body. */
export function json(value: unknown, extra: Partial<TransportResponse> = {}): Partial<TransportResponse> {
  return { body: encoder.encode(JSON.stringify(value)), ...extra };
}

/** A JSON-RPC result response. */
export function result(id: number | string, value: unknown, extra: Partial<TransportResponse> = {}): Partial<TransportResponse> {
  return json({ jsonrpc: "2.0", id, result: value }, extra);
}

/** An environment reader over a plain object. */
export function envOf(values: Record<string, string> = {}): EnvReader {
  return (name) => values[name];
}

/** Serialise a JSON-RPC request line. */
export function request(id: number | string, method: string, params?: unknown): string {
  return JSON.stringify(params === undefined ? { jsonrpc: "2.0", id, method } : { jsonrpc: "2.0", id, method, params });
}

/** The initialize request used across tests. */
export const INITIALIZE: string = request(1, "initialize", {
  protocolVersion: "2025-11-25",
  capabilities: {},
  clientInfo: { name: "test", version: "0" },
});

/** The server's answer to {@link INITIALIZE}. */
export function initialized(sessionId?: string): Partial<TransportResponse> {
  return result(1, { protocolVersion: "2025-11-25", capabilities: { tools: {} }, serverInfo: { name: "igneos-x402", version: "1" } }, { sessionId });
}

/** An x402 V2 challenge as the service returns it for an unsigned call. */
export const CHALLENGE = {
  x402Version: 2,
  error: "payment_required",
  resource: { url: "https://igneos.systems/api/v1/example.php", description: "Example", mimeType: "application/json" },
  accepts: [
    {
      scheme: "exact",
      network: "eip155:8453",
      amount: "5000",
      asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      payTo: "0x505C88E6Dfa6e54b8851939dBEb5303c2080f816",
      maxTimeoutSeconds: 60,
      extra: { name: "USD Coin", version: "2" },
    },
    {
      scheme: "exact",
      network: "eip155:137",
      amount: "5000",
      asset: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
      payTo: "0x505C88E6Dfa6e54b8851939dBEb5303c2080f816",
      maxTimeoutSeconds: 60,
      extra: { name: "USD Coin", version: "2" },
    },
  ],
};

/** A signed x402 V2 payment for `amount` atomic USDC on Base. The signature is a placeholder. */
export function payment(amount: string): Record<string, unknown> {
  return {
    x402Version: 2,
    accepted: { scheme: "exact", network: "eip155:8453", amount, asset: CHALLENGE.accepts[0].asset, payTo: CHALLENGE.accepts[0].payTo },
    payload: {
      signature: "0x" + "ab".repeat(65),
      authorization: {
        from: "0x" + "11".repeat(20),
        to: CHALLENGE.accepts[0].payTo,
        value: amount,
        validAfter: "0",
        validBefore: "9999999999",
        nonce: "0x" + "22".repeat(32),
      },
    },
  };
}

/** A `tools/call` request, optionally carrying a signed payment. */
export function toolCall(id: number, signed?: Record<string, unknown> | string): string {
  const params: Record<string, unknown> = { name: "example_tool", arguments: { q: "x" } };
  if (signed !== undefined) params._meta = { "x402/payment": signed };
  return request(id, "tools/call", params);
}

/** A tool definition as `tools/list` returns it. */
export function tool(name: string, usd: string, amount: string): Record<string, unknown> {
  return {
    name,
    title: `${name} title`,
    description: `${name} description`,
    inputSchema: { type: "object", properties: {} },
    _meta: {
      "x402/price": { amount, usd, asset: "USDC", network: "eip155:8453", payTo: CHALLENGE.accepts[0].payTo, scheme: "exact" },
      "x402/resource": `https://igneos.systems/api/v1/${name}.php`,
    },
  };
}

/** A parsed response, loosely typed so tests can reach into it. */
// deno-lint-ignore no-explicit-any
export type Reply = Record<string, any>;

/** Parse one response line. */
export function parse(line: string | null): Reply {
  if (line === null) throw new Error("expected a response line");
  if (line.includes("\n")) throw new Error("response spans more than one line");
  return JSON.parse(line);
}
