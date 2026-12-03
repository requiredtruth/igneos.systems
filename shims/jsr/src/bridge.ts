/**
 * The bridge turns one JSON-RPC message from stdin into one HTTPS exchange
 * with the fixed Igneos MCP endpoint and returns the line to write to stdout.
 *
 * Rules it enforces:
 * - requests, tool schemas, prices, payment challenges and receipts pass
 *   through unchanged;
 * - a signed (paid) call is sent at most once and is never retried;
 * - a signed call above `IGNEOS_MAX_PRICE_USDC` is refused before it is sent;
 * - only read-only discovery requests are retried, with exponential backoff;
 * - the `Mcp-Session-Id` and negotiated protocol version follow the MCP
 *   Streamable HTTP lifecycle: issued at `initialize`, sent on every later
 *   request, renewed once when the server expires it, and ended on shutdown.
 *
 * @module
 */

import {
  ENV,
  MAX_ATTEMPTS,
  MAX_REQUEST_BYTES,
  ONBOARDING_META,
  PAYMENT_META,
  RETRY_BASE_MS,
  RETRY_CAP_MS,
  SIGNED_DEADLINE_MS,
  UNSIGNED_DEADLINE_MS,
} from "./constants.ts";
import { has, isObject, isValidId, type JsonObject, type JsonRpcId, parseJson, RPC, rpcError, rpcResult, singleLine } from "./jsonrpc.ts";
import { buildOnboarding, type EnvReader, isChallenge, onboardingEnabled, type OnboardingStage, onboardingText, priceCeiling } from "./onboarding.ts";
import { createHttpTransport, type Transport, TransportError, type TransportResponse } from "./transport.ts";

/** Optional collaborators, mainly for tests and embedding. */
export interface BridgeOptions {
  /** HTTP transport. Defaults to the fixed-endpoint HTTPS transport. */
  transport?: Transport;
  /** Environment reader. Defaults to an empty environment. */
  env?: EnvReader;
  /** Delay function used between retries. */
  sleep?: (ms: number) => Promise<void>;
  /** Random source in `[0, 1)` used for retry jitter. */
  random?: () => number;
  /** Receives one-line diagnostics. Never receives payment data. */
  log?: (line: string) => void;
}

/** How the stdio loop should schedule a message. */
export type MessageKind = "barrier" | "ordered" | "tool";

/** A stateful stdio-to-HTTP bridge for one MCP client connection. */
export interface Bridge {
  /**
   * Handle one JSON-RPC message.
   *
   * @param raw The message bytes or text, without the trailing line break.
   * @param emit Receives extra server messages that precede the response.
   * @returns The response line, or `null` when nothing is written.
   */
  handle(raw: Uint8Array | string, emit?: (line: string) => void): Promise<string | null>;
  /** Decide how a message is scheduled, without sending anything. */
  classify(raw: Uint8Array | string): MessageKind;
  /** End the server session, if one was issued. Never throws. */
  close(): Promise<void>;
  /** The negotiated protocol version and session, for diagnostics. */
  state(): { protocolVersion: string | undefined; sessionId: string | undefined };
}

const RETRYABLE_METHODS: ReadonlySet<string> = new Set([
  "initialize",
  "ping",
  "tools/list",
  "resources/list",
  "resources/templates/list",
  "prompts/list",
]);
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([408, 425, 429, 500, 502, 503, 504]);
/** Failures that the same request would hit again, so repeating it cannot help. */
const NEVER_RETRY: ReadonlySet<string> = new Set(["redirect", "oversize", "permission"]);
const PROTOCOL_VERSION = /^\d{4}-\d{2}-\d{2}$/;
const SESSION_ID = /^[\x21-\x7e]{1,256}$/;
const JSON_TYPE = /^application\/json(?:\s*;|$)/;
const SSE_TYPE = /^text\/event-stream(?:\s*;|$)/;
const decoder = new TextDecoder("utf-8", { fatal: true });
const encoder = new TextEncoder();
const INITIALIZED = encoder.encode('{"jsonrpc":"2.0","method":"notifications/initialized"}');

const SIGNED_UNKNOWN =
  "Payment outcome unknown. Do not authorize another payment until the original authorization has been reconciled against the wallet's transactions.";
const UNAVAILABLE = "The Igneos MCP endpoint is unavailable or returned an invalid response.";
const BLOCKED = "The runtime blocked network access to igneos.systems, so nothing was sent. With Deno, start the transport with --allow-net=igneos.systems.";
const EXPIRED = "The MCP session expired and could not be renewed. Send initialize again.";

function toBytes(raw: Uint8Array | string): Uint8Array {
  return typeof raw === "string" ? encoder.encode(raw) : raw;
}

function decode(bytes: Uint8Array): string | undefined {
  try {
    return decoder.decode(bytes);
  } catch {
    return undefined;
  }
}

/** Decode base64 or base64url JSON, as used by x402 HTTP headers. */
function base64Json(value: unknown): JsonObject | undefined {
  if (typeof value !== "string" || value.length === 0 || value.length > 65_536) return undefined;
  try {
    const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
    const parsed = parseJson(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
    return isObject(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/** The signed x402 payment attached to a `tools/call`, if any. */
function attachedPayment(message: JsonObject): unknown {
  if (message.method !== "tools/call" || !isObject(message.params)) return undefined;
  const meta = message.params._meta;
  if (!isObject(meta)) return undefined;
  const payment = meta[PAYMENT_META];
  return payment === undefined || payment === null ? undefined : payment;
}

/**
 * The amount a signed payment authorizes, in atomic units. Reads the x402 V2
 * `accepted.amount` and the EVM `payload.authorization.value`; when several
 * are present the largest one counts. A base64 JSON payment is decoded first.
 * Returns `null` when no amount can be read.
 */
export function authorizedAmount(payment: unknown): bigint | null {
  const value = typeof payment === "string" ? base64Json(payment) : payment;
  if (!isObject(value)) return null;
  const candidates: unknown[] = [];
  if (isObject(value.accepted)) candidates.push(value.accepted.amount, value.accepted.maxAmountRequired);
  if (isObject(value.payload) && isObject(value.payload.authorization)) candidates.push(value.payload.authorization.value);
  let amount: bigint | null = null;
  for (const candidate of candidates) {
    if (typeof candidate !== "string" || !/^\d{1,30}$/.test(candidate)) continue;
    const atomic = BigInt(candidate);
    if (amount === null || atomic > amount) amount = atomic;
  }
  return amount;
}

/** Split a `text/event-stream` body into the JSON messages it carries. */
export function parseEventStream(text: string): unknown[] {
  const messages: unknown[] = [];
  for (const block of text.split(/\r?\n\r?\n/)) {
    const data: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
    }
    if (data.length === 0) continue;
    const parsed = parseJson(data.join("\n"));
    if (parsed !== undefined) messages.push(parsed);
  }
  return messages;
}

function validReply(reply: unknown, id: JsonRpcId): reply is JsonObject {
  return isObject(reply) && reply.jsonrpc === "2.0" && reply.id === id && has(reply, "result") !== has(reply, "error");
}

function retryDelay(attempt: number, retryAfter: string | undefined, random: () => number): number {
  const backoff = Math.min(RETRY_CAP_MS, RETRY_BASE_MS * 2 ** attempt);
  const jittered = backoff / 2 + random() * (backoff / 2);
  const seconds = retryAfter !== undefined && /^\d{1,3}$/.test(retryAfter.trim()) ? Number(retryAfter.trim()) : 0;
  return Math.round(Math.max(jittered, Math.min(seconds * 1000, RETRY_CAP_MS)));
}

interface Sent {
  response: TransportResponse;
  /** The session the request carried, so a late 404 is matched to the right session. */
  usedSession: string | undefined;
}

/**
 * Create a bridge.
 *
 * @param options Optional transport, environment and timing collaborators.
 * @returns A bridge holding the session state of one client connection.
 */
export function makeBridge(options: BridgeOptions = {}): Bridge {
  const transport = options.transport ?? createHttpTransport();
  const env: EnvReader = options.env ?? (() => undefined);
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const random = options.random ?? Math.random;
  const log = options.log ?? (() => {});
  let protocolVersion: string | undefined;
  let sessionId: string | undefined;
  /** The client's last accepted `initialize`, replayed to renew an expired session. */
  let handshake: { body: Uint8Array; id: JsonRpcId } | undefined;
  let renewing: Promise<boolean> | undefined;

  /** Wrap a payment challenge as a tool result that carries onboarding guidance. */
  function guided(id: JsonRpcId, stage: OnboardingStage, challenge: JsonObject | undefined, base?: JsonObject): string {
    const result: JsonObject = base ? { ...base } : { isError: true, content: [], structuredContent: challenge ?? { error: "payment_required" } };
    if (!onboardingEnabled(env)) {
      if (!base) result.content = [{ type: "text", text: JSON.stringify(result.structuredContent) }];
      return rpcResult(id, result);
    }
    const onboarding = buildOnboarding(stage, env, challenge);
    const content = Array.isArray(result.content) ? [...result.content] : [];
    content.push({ type: "text", text: onboardingText(onboarding) });
    result.content = content;
    result._meta = { ...(isObject(result._meta) ? result._meta : {}), [ONBOARDING_META]: onboarding };
    return rpcResult(id, result);
  }

  async function exchange(body: Uint8Array, method: string, signed: boolean, initializing: boolean): Promise<Sent> {
    const retryable = !signed && RETRYABLE_METHODS.has(method);
    for (let attempt = 0;; attempt++) {
      if (!initializing && renewing !== undefined) await renewing;
      const usedSession = initializing ? undefined : sessionId;
      const last = !retryable || attempt >= MAX_ATTEMPTS - 1;
      try {
        const response = await transport({
          method: "POST",
          body,
          protocolVersion: initializing ? undefined : protocolVersion,
          sessionId: usedSession,
          deadlineMs: signed ? SIGNED_DEADLINE_MS : UNSIGNED_DEADLINE_MS,
        });
        if (last || !RETRYABLE_STATUS.has(response.status)) return { response, usedSession };
        log(`retrying ${method} after HTTP ${response.status}`);
        await sleep(retryDelay(attempt, response.retryAfter, random));
      } catch (error) {
        const reason = error instanceof TransportError ? error.reason : "network";
        if (last || NEVER_RETRY.has(reason)) throw error;
        log(`retrying ${method} after ${reason} failure`);
        await sleep(retryDelay(attempt, undefined, random));
      }
    }
  }

  /** Take the protocol version and session from an accepted `initialize`. */
  function adopt(result: JsonObject, response: TransportResponse): void {
    const negotiated = result.protocolVersion;
    protocolVersion = typeof negotiated === "string" && PROTOCOL_VERSION.test(negotiated) ? negotiated : undefined;
    sessionId = typeof response.sessionId === "string" && SESSION_ID.test(response.sessionId) ? response.sessionId : undefined;
  }

  /** Find the JSON-RPC reply for `id` in a JSON or event-stream response. */
  function readReply(response: TransportResponse, id: JsonRpcId, emit?: (line: string) => void): { reply: JsonObject; text: string } | undefined {
    const text = decode(response.body);
    if (text === undefined) return undefined;
    if (JSON_TYPE.test(response.contentType)) {
      const reply = parseJson(text);
      return validReply(reply, id) ? { reply, text } : undefined;
    }
    if (!SSE_TYPE.test(response.contentType)) return undefined;
    let found: JsonObject | undefined;
    for (const candidate of parseEventStream(text)) {
      if (validReply(candidate, id)) found = candidate;
      else if (isObject(candidate) && typeof candidate.method === "string" && emit) emit(JSON.stringify(candidate));
    }
    return found === undefined ? undefined : { reply: found, text: JSON.stringify(found) };
  }

  /**
   * Start a new session after the server reported that `expired` is gone, by
   * replaying the client's own `initialize`. Concurrent callers share one attempt.
   */
  function renew(expired: string): Promise<boolean> {
    if (renewing !== undefined) return renewing;
    if (sessionId !== expired) return Promise.resolve(true); // another request already renewed it
    const saved = handshake;
    sessionId = undefined;
    if (saved === undefined) return Promise.resolve(false);
    const attempt = (async (): Promise<boolean> => {
      try {
        log("the server session expired; starting a new one");
        const { response } = await exchange(saved.body, "initialize", false, true);
        const parsed = response.status === 200 ? readReply(response, saved.id) : undefined;
        if (parsed === undefined || !isObject(parsed.reply.result)) return false;
        adopt(parsed.reply.result, response);
        try {
          await transport({ method: "POST", body: INITIALIZED, protocolVersion, sessionId, deadlineMs: UNSIGNED_DEADLINE_MS });
        } catch {
          log("the new session could not be confirmed");
        }
        return true;
      } catch {
        return false;
      }
    })();
    renewing = attempt;
    void attempt.then(() => {
      if (renewing === attempt) renewing = undefined;
    });
    return attempt;
  }

  function classify(raw: Uint8Array | string): MessageKind {
    const bytes = toBytes(raw);
    if (bytes.byteLength > MAX_REQUEST_BYTES) return "ordered";
    const message = parseJson(bytes);
    if (!isObject(message)) return "ordered";
    if (message.method === "initialize") return "barrier";
    return message.method === "tools/call" && has(message, "id") ? "tool" : "ordered";
  }

  async function handle(raw: Uint8Array | string, emit?: (line: string) => void): Promise<string | null> {
    const body = toBytes(raw);
    if (body.byteLength > MAX_REQUEST_BYTES) return rpcError(null, RPC.invalidRequest, "Request too large.");
    const message = parseJson(body);
    if (message === undefined) return rpcError(null, RPC.parseError, "Parse error.");
    if (Array.isArray(message)) return rpcError(null, RPC.invalidRequest, "Batch requests are not supported.");
    if (!isObject(message)) return rpcError(null, RPC.invalidRequest, "Invalid request.");

    const hasId = has(message, "id");
    const id: JsonRpcId = hasId && isValidId(message.id) ? message.id : null;
    const isResponse = typeof message.method !== "string" && hasId && has(message, "result") !== has(message, "error");
    if (message.jsonrpc !== "2.0" || (hasId && !isValidId(message.id)) || (typeof message.method !== "string" && !isResponse)) {
      return rpcError(id, RPC.invalidRequest, "Invalid request.");
    }

    const method = typeof message.method === "string" ? message.method : "";
    const notification = !hasId || isResponse;
    const initializing = method === "initialize" && !notification;
    const payment = attachedPayment(message);
    const signed = payment !== undefined;

    if (signed) {
      const ceiling = priceCeiling(env);
      if (ceiling === "invalid") {
        return rpcError(id, RPC.transport, `${ENV.maxPrice} is not a plain USDC amount, so the signed call was not sent.`, {
          reason: "invalid_spending_ceiling",
          sent: false,
        });
      }
      if (ceiling !== null) {
        const amount = authorizedAmount(payment);
        if (amount === null) {
          return rpcError(
            id,
            RPC.transport,
            `The signed payment does not state an amount that can be checked against ${ENV.maxPrice}, so the call was not sent.`,
            {
              reason: "unreadable_payment_amount",
              sent: false,
            },
          );
        }
        if (amount > ceiling.atomic) {
          log("signed call refused: above the configured spending ceiling");
          return guided(id, "over_spending_ceiling", undefined, {
            isError: true,
            content: [],
            structuredContent: {
              error: "over_spending_ceiling",
              sent: false,
              authorizedAtomic: amount.toString(),
              ceilingUSDC: ceiling.text,
            },
          });
        }
      }
    }

    if (initializing) {
      // A new initialize starts a new session lifecycle.
      sessionId = undefined;
      protocolVersion = undefined;
      handshake = undefined;
    }
    let sent: Sent;
    try {
      sent = await exchange(body, method, signed, initializing);
      if (sent.response.status === 404 && sent.usedSession !== undefined) {
        if (signed) {
          // A signed call is never repeated, even when only the session was refused.
          void renew(sent.usedSession);
          return rpcError(id, RPC.transport, SIGNED_UNKNOWN, { reason: "session_expired", signedOutcomeUnknown: true });
        }
        const renewed = await renew(sent.usedSession);
        if (renewed) sent = await exchange(body, method, signed, initializing);
        if (!renewed || (sent.response.status === 404 && sent.usedSession !== undefined)) {
          return notification ? null : rpcError(id, RPC.transport, EXPIRED, { reason: "session_expired", retryable: true });
        }
      }
    } catch (error) {
      const reason = error instanceof TransportError ? error.reason : "network";
      if (notification) {
        log(`notification not delivered (${reason})`);
        return null;
      }
      if (reason === "permission") return rpcError(id, RPC.transport, BLOCKED, { reason, sent: false, retryable: false });
      if (signed) return rpcError(id, RPC.transport, SIGNED_UNKNOWN, { reason, signedOutcomeUnknown: true });
      return rpcError(id, RPC.transport, UNAVAILABLE, { reason, retryable: !NEVER_RETRY.has(reason) });
    }
    const response = sent.response;

    if (notification) {
      if (response.status !== 200 && response.status !== 202 && response.status !== 204) log(`notification answered HTTP ${response.status}`);
      return null;
    }

    if (response.status === 402 && method === "tools/call") {
      const fromBody = parseJson(response.body);
      if (validReply(fromBody, id)) return finish(fromBody, decode(response.body) ?? JSON.stringify(fromBody), id, body, signed, initializing, response);
      const challenge = base64Json(response.paymentRequired) ?? (isObject(fromBody) ? fromBody : undefined);
      return guided(id, signed ? "payment_not_accepted" : "payment_required", challenge);
    }

    if (response.status !== 200) {
      if (signed) return rpcError(id, RPC.transport, SIGNED_UNKNOWN, { reason: "http_status", httpStatus: response.status, signedOutcomeUnknown: true });
      return rpcError(id, RPC.transport, UNAVAILABLE, { reason: "http_status", httpStatus: response.status, retryable: RETRYABLE_STATUS.has(response.status) });
    }

    const parsed = readReply(response, id, emit);
    if (parsed === undefined) {
      if (signed) return rpcError(id, RPC.transport, SIGNED_UNKNOWN, { reason: "invalid_response", signedOutcomeUnknown: true });
      return rpcError(id, RPC.transport, UNAVAILABLE, { reason: "invalid_response", retryable: false });
    }
    return finish(parsed.reply, parsed.text, id, body, signed, initializing, response);
  }

  function finish(
    reply: JsonObject,
    text: string,
    id: JsonRpcId,
    request: Uint8Array,
    signed: boolean,
    initializing: boolean,
    response: TransportResponse,
  ): string {
    const result = reply.result;
    if (initializing && isObject(result)) {
      adopt(result, response);
      handshake = { body: request.slice(), id };
    }
    if (isObject(result) && result.isError === true && onboardingEnabled(env)) {
      const meta = isObject(result._meta) ? result._meta : {};
      const challenge = isChallenge(result.structuredContent)
        ? result.structuredContent
        : isChallenge(meta["x402/payment-required"])
        ? meta["x402/payment-required"]
        : undefined;
      if (challenge) return guided(id, signed ? "payment_not_accepted" : "payment_required", challenge, result);
    }
    return singleLine(text);
  }

  async function close(): Promise<void> {
    const current = sessionId;
    sessionId = undefined;
    handshake = undefined;
    if (current === undefined) return;
    try {
      await transport({ method: "DELETE", body: new Uint8Array(0), protocolVersion, sessionId: current, deadlineMs: 5_000 });
    } catch { /* the server may not support explicit termination */ }
  }

  return {
    handle,
    classify,
    close,
    state: () => ({ protocolVersion, sessionId }),
  };
}
