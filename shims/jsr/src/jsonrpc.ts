/**
 * Small JSON-RPC 2.0 helpers shared by the bridge and the stdio loop.
 *
 * @module
 */

/** A JSON-RPC request identifier. */
export type JsonRpcId = string | number | null;

/** A parsed JSON object. */
export type JsonObject = Record<string, unknown>;

/** Standard JSON-RPC error codes used by this transport. */
export const RPC = {
  parseError: -32700,
  invalidRequest: -32600,
  transport: -32000,
} as const;

/** True for a non-null, non-array object. */
export function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** True when `id` is a legal JSON-RPC id: a string, a safe integer or null. */
export function isValidId(id: unknown): id is JsonRpcId {
  return id === null || typeof id === "string" || (typeof id === "number" && Number.isSafeInteger(id));
}

/** True when the object carries its own `key`. */
export function has(value: JsonObject, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

/** Serialise a JSON-RPC error response on one line. */
export function rpcError(id: JsonRpcId, code: number, message: string, data?: JsonObject): string {
  const error: JsonObject = { code, message };
  if (data !== undefined) error.data = data;
  return JSON.stringify({ jsonrpc: "2.0", id, error });
}

/** Serialise a JSON-RPC result response on one line. */
export function rpcResult(id: JsonRpcId, result: JsonObject): string {
  return JSON.stringify({ jsonrpc: "2.0", id, result });
}

const decoder = new TextDecoder("utf-8", { fatal: true });

/**
 * Strict JSON parse for bytes or text. Rejects invalid UTF-8 and the
 * non-standard numeric tokens some parsers accept. Returns `undefined` on any
 * failure so callers can fail closed without a try block.
 */
export function parseJson(input: Uint8Array | string): unknown {
  try {
    const text = typeof input === "string" ? input : decoder.decode(input);
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Put valid JSON on a single line. In valid JSON a raw line break can only
 * appear between tokens, so replacing it with a space never changes a value.
 */
export function singleLine(json: string): string {
  return json.trim().replace(/[\r\n]+/g, " ");
}
