/**
 * Read-only discovery of the Igneos tool catalog.
 *
 * Discovery sends `initialize`, `notifications/initialized` and `tools/list`
 * only. It never sends `tools/call`, so it can never start a payment.
 *
 * @module
 */

import { type Bridge, makeBridge } from "./bridge.ts";
import { DISCOVERY_PROTOCOL_VERSION, ENDPOINT, MAX_PAGES, VERSION } from "./constants.ts";
import { isObject, type JsonObject, parseJson } from "./jsonrpc.ts";
import { atomicToUSDC, usdcToAtomic } from "./onboarding.ts";

/** The result of one discovery run. */
export interface Discovery {
  /** The endpoint that was read. Always the fixed Igneos endpoint. */
  endpoint: string;
  /** Protocol version the server agreed to. */
  protocolVersion: string | null;
  /** The server's `serverInfo`. */
  server: JsonObject | null;
  /** Every tool definition, exactly as the server returned it. */
  tools: JsonObject[];
  /** Number of `tools/list` pages read. */
  pages: number;
  /** True when more pages existed than `MAX_PAGES`. */
  truncated: boolean;
  /** Wall-clock time of the whole run in milliseconds. */
  latencyMs: number;
  /** When the run finished, in milliseconds since the Unix epoch. */
  fetchedAt: number;
}

/** A tool reduced to what a buyer needs to choose and call it. */
export interface ToolSummary {
  /** Tool name used in `tools/call`. */
  name: string;
  /** Short title, when the server provides one. */
  title: string | null;
  /** What the tool returns. */
  description: string;
  /** Exact per-call price in USDC, when advertised. */
  priceUSDC: string | null;
  /** Settlement network for the advertised price. */
  network: string | null;
  /** The paid HTTP resource behind the tool, when advertised. */
  resource: string | null;
  /** JSON Schema of the tool's arguments. */
  inputSchema: unknown;
}

/** Lowest and highest advertised price across a tool list. */
export interface PriceRange {
  /** Lowest per-call price in USDC. */
  minUSDC: string;
  /** Highest per-call price in USDC. */
  maxUSDC: string;
  /** Number of tools that advertise a price. */
  priced: number;
}

/** Atomic USDC price advertised in a tool's `_meta["x402/price"]`. */
export function toolPriceAtomic(tool: JsonObject): bigint | null {
  const meta = isObject(tool._meta) ? tool._meta : undefined;
  const price = meta && isObject(meta["x402/price"]) ? meta["x402/price"] : undefined;
  if (!price) return null;
  if (typeof price.amount === "string" && /^\d{1,30}$/.test(price.amount)) return BigInt(price.amount);
  if (typeof price.usd === "string") return usdcToAtomic(price.usd);
  return null;
}

/** Reduce raw tool definitions to buyer-facing summaries. */
export function summarizeTools(tools: JsonObject[]): ToolSummary[] {
  return tools.map((tool) => {
    const meta = isObject(tool._meta) ? tool._meta : {};
    const price = isObject(meta["x402/price"]) ? meta["x402/price"] : {};
    const atomic = toolPriceAtomic(tool);
    return {
      name: typeof tool.name === "string" ? tool.name : "",
      title: typeof tool.title === "string" ? tool.title : null,
      description: typeof tool.description === "string" ? tool.description : "",
      priceUSDC: atomic === null ? null : atomicToUSDC(atomic.toString()),
      network: typeof price.network === "string" ? price.network : null,
      resource: typeof meta["x402/resource"] === "string" ? meta["x402/resource"] as string : null,
      inputSchema: tool.inputSchema ?? null,
    };
  });
}

/** Lowest and highest advertised price, or `null` when no tool advertises one. */
export function priceRange(tools: JsonObject[]): PriceRange | null {
  let min: bigint | null = null;
  let max: bigint | null = null;
  let priced = 0;
  for (const tool of tools) {
    const atomic = toolPriceAtomic(tool);
    if (atomic === null) continue;
    priced++;
    if (min === null || atomic < min) min = atomic;
    if (max === null || atomic > max) max = atomic;
  }
  if (min === null || max === null) return null;
  return { minUSDC: atomicToUSDC(min.toString()) ?? "", maxUSDC: atomicToUSDC(max.toString()) ?? "", priced };
}

/**
 * Initialize and read every page of `tools/list`.
 *
 * @param bridge Bridge to use; a new one is created when omitted.
 * @param now Clock, for tests.
 * @returns The catalog exactly as the server returned it.
 * @throws When the server cannot be reached or answers with an error.
 */
export async function discover(bridge: Bridge = makeBridge(), now: () => number = Date.now): Promise<Discovery> {
  let id = 0;
  const call = async (method: string, params: JsonObject): Promise<JsonObject> => {
    const raw = await bridge.handle(JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }));
    const reply = raw === null ? undefined : parseJson(raw);
    if (!isObject(reply)) throw new Error(`${method} returned no response`);
    if (isObject(reply.error)) throw new Error(`${method} failed: ${String(reply.error.message ?? "error")}`);
    if (!isObject(reply.result)) throw new Error(`${method} returned no result`);
    return reply.result;
  };
  const started = now();
  const init = await call("initialize", {
    protocolVersion: DISCOVERY_PROTOCOL_VERSION,
    capabilities: {},
    clientInfo: { name: "igneos-mcp-jsr", version: VERSION },
  });
  await bridge.handle(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }));
  const tools: JsonObject[] = [];
  let cursor: string | undefined;
  let pages = 0;
  do {
    const list = await call("tools/list", cursor === undefined ? {} : { cursor });
    if (!Array.isArray(list.tools)) throw new Error("tools/list returned no tools array");
    for (const tool of list.tools) if (isObject(tool)) tools.push(tool);
    cursor = typeof list.nextCursor === "string" && list.nextCursor !== "" ? list.nextCursor : undefined;
    pages++;
  } while (cursor !== undefined && pages < MAX_PAGES);
  await bridge.close();
  return {
    endpoint: ENDPOINT,
    protocolVersion: typeof init.protocolVersion === "string" ? init.protocolVersion : null,
    server: isObject(init.serverInfo) ? init.serverInfo : null,
    tools,
    pages,
    truncated: cursor !== undefined,
    latencyMs: now() - started,
    fetchedAt: now(),
  };
}
