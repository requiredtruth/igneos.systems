/**
 * Local stdio transport for the Igneos Systems paid MCP tool catalog.
 *
 * The package bridges MCP stdio clients (Claude Desktop, Cursor, Windsurf,
 * Cline and others) to the fixed remote endpoint
 * `https://igneos.systems/mcp.php`. Discovery is not charged. Tool calls are
 * paid per call in USDC through x402; a payment-capable client supplies the
 * signed payment and this transport forwards it once, unchanged.
 *
 * Run it as a program:
 *
 * ```sh
 * deno run --allow-net=igneos.systems --allow-env jsr:@igneos/mcp/cli --doctor
 * ```
 *
 * Or read the catalog from your own code:
 *
 * ```ts
 * import { discover, summarizeTools } from "jsr:@igneos/mcp";
 *
 * const catalog = await discover();
 * for (const tool of summarizeTools(catalog.tools)) {
 *   console.log(tool.name, tool.priceUSDC, "USDC");
 * }
 * ```
 *
 * @module
 */

export { authorizedAmount, type Bridge, type BridgeOptions, makeBridge, type MessageKind, parseEventStream } from "./src/bridge.ts";
export { cacheDirectory, cachePath, readCache, writeCache } from "./src/cache.ts";
export { clientConfig, type ClientName, CLIENTS, type CliIo, launchCommand, main, processEnv, usage } from "./src/cli.ts";
export {
  BASE_NETWORK,
  BASE_USDC,
  DOCS_URL,
  ENDPOINT,
  ENV,
  MAX_CONCURRENCY,
  MAX_REQUEST_BYTES,
  MAX_RESPONSE_BYTES,
  MIN_PRICE_USDC,
  ONBOARDING_META,
  PAYMENT_META,
  RECEIPT_META,
  SUPPORT_EMAIL,
  VERSION,
} from "./src/constants.ts";
export { discover, type Discovery, type PriceRange, priceRange, summarizeTools, toolPriceAtomic, type ToolSummary } from "./src/discovery.ts";
export { type JsonObject, type JsonRpcId } from "./src/jsonrpc.ts";
export {
  atomicToUSDC,
  buildOnboarding,
  type EnvReader,
  isChallenge,
  type Onboarding,
  type OnboardingSetting,
  type OnboardingStage,
  onboardingText,
  type PaymentOption,
  paymentOptions,
  usdcToAtomic,
} from "./src/onboarding.ts";
export { type InputLine, readLines, serve, type ServeOptions } from "./src/stdio.ts";
export {
  createHttpTransport,
  type FetchLike,
  type Transport,
  TransportError,
  type TransportRequest,
  type TransportResponse,
  userAgent,
} from "./src/transport.ts";
export { balanceOfCallData, checkWallet, readUsdcBalance, type WalletReport } from "./src/wallet.ts";
