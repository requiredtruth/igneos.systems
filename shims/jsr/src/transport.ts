/**
 * HTTPS transport to the fixed Igneos MCP endpoint.
 *
 * One request in, one bounded response out. Redirects are refused, the body is
 * size-limited while it is read, and every request has a deadline.
 *
 * @module
 */

import { ENDPOINT, MAX_RESPONSE_BYTES, VERSION } from "./constants.ts";

/** What the bridge asks the transport to send. */
export interface TransportRequest {
  /** HTTP method. `DELETE` ends a server session; everything else is `POST`. */
  method: "POST" | "DELETE";
  /** JSON-RPC message bytes. Empty for `DELETE`. */
  body: Uint8Array;
  /** Negotiated MCP protocol version, sent as `MCP-Protocol-Version`. */
  protocolVersion?: string;
  /** Server-issued session, sent as `Mcp-Session-Id`. */
  sessionId?: string;
  /** Abort the request after this many milliseconds. */
  deadlineMs: number;
}

/** What the transport hands back to the bridge. */
export interface TransportResponse {
  /** HTTP status code. */
  status: number;
  /** Lower-cased `Content-Type`, or an empty string. */
  contentType: string;
  /** Response body, at most `MAX_RESPONSE_BYTES` long. */
  body: Uint8Array;
  /** `Mcp-Session-Id` response header, when present. */
  sessionId?: string;
  /** `PAYMENT-REQUIRED` response header (base64 JSON), when present. */
  paymentRequired?: string;
  /** `Retry-After` response header, when present. */
  retryAfter?: string;
}

/** A function that performs one HTTP exchange with the fixed endpoint. */
export type Transport = (request: TransportRequest) => Promise<TransportResponse>;

/** The subset of `fetch` this module needs; lets tests supply a fake. */
export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

/** A transport failure that happened before a complete response was read. */
export class TransportError extends Error {
  /** Short machine-readable cause: `timeout`, `network`, `redirect`, `oversize` or `permission`. */
  readonly reason: string;
  /** Build an error with a machine-readable reason. */
  constructor(reason: string, message: string) {
    super(message);
    this.name = "TransportError";
    this.reason = reason;
  }
}

function runtimeLabel(): string {
  const g = globalThis as { Deno?: { version?: { deno?: string } }; Bun?: { version?: string }; process?: { versions?: { node?: string } } };
  if (g.Deno?.version?.deno) return `deno/${g.Deno.version.deno}`;
  if (g.Bun?.version) return `bun/${g.Bun.version}`;
  if (g.process?.versions?.node) return `node/${g.process.versions.node}`;
  return "unknown";
}

/** `User-Agent` sent with every request. Contains no user or machine details. */
export function userAgent(): string {
  return `igneos-mcp-jsr/${VERSION} (${runtimeLabel()})`;
}

async function readBounded(response: Response, limit: number): Promise<Uint8Array> {
  if (!response.body) return new Uint8Array(0);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) throw new TransportError("oversize", "Response exceeds the size limit.");
      chunks.push(value);
    }
  } finally {
    try {
      await reader.cancel();
    } catch { /* the stream is already finished or broken */ }
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Create the production transport.
 *
 * @param fetchImpl `fetch` replacement, used by tests.
 * @returns A transport bound to the fixed Igneos endpoint.
 */
export function createHttpTransport(fetchImpl: FetchLike = (input, init) => fetch(input, init)): Transport {
  const agent = userAgent();
  return async (request: TransportRequest): Promise<TransportResponse> => {
    const headers: Record<string, string> = {
      "Accept": "application/json, text/event-stream",
      "User-Agent": agent,
    };
    if (request.method === "POST") headers["Content-Type"] = "application/json";
    if (request.protocolVersion) headers["MCP-Protocol-Version"] = request.protocolVersion;
    if (request.sessionId) headers["Mcp-Session-Id"] = request.sessionId;

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, request.deadlineMs);
    try {
      const response = await fetchImpl(ENDPOINT, {
        method: request.method,
        headers,
        body: request.method === "POST" ? request.body as BodyInit : undefined,
        redirect: "manual",
        signal: controller.signal,
      });
      if ((response.status >= 300 && response.status < 400) || response.type === "opaqueredirect") {
        try {
          await response.body?.cancel();
        } catch { /* nothing left to release */ }
        throw new TransportError("redirect", "The endpoint answered with a redirect, which is refused.");
      }
      const body = await readBounded(response, MAX_RESPONSE_BYTES);
      return {
        status: response.status,
        contentType: (response.headers.get("content-type") ?? "").toLowerCase(),
        body,
        sessionId: response.headers.get("mcp-session-id") ?? undefined,
        paymentRequired: response.headers.get("payment-required") ?? undefined,
        retryAfter: response.headers.get("retry-after") ?? undefined,
      };
    } catch (error) {
      if (error instanceof TransportError) throw error;
      if (timedOut) throw new TransportError("timeout", "The endpoint did not answer before the deadline.");
      // Deno refuses the request before any network activity when --allow-net does not cover the host.
      if (error instanceof Error && (error.name === "NotCapable" || error.name === "PermissionDenied")) {
        throw new TransportError("permission", "The runtime blocked network access to igneos.systems.");
      }
      throw new TransportError("network", "The endpoint could not be reached.");
    } finally {
      clearTimeout(timer);
    }
  };
}
