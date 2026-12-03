/**
 * Fixed values for the Igneos Systems MCP transport.
 *
 * The remote endpoint is a constant on purpose: this client only ever talks to
 * the published Igneos MCP service and cannot be pointed at another host.
 *
 * @module
 */

/** Package version. Kept equal to `deno.json` by a test. */
export const VERSION = "0.1.0";

/** The only remote MCP endpoint this transport connects to. */
export const ENDPOINT = "https://igneos.systems/mcp.php";

/** Product documentation and prices. */
export const DOCS_URL = "https://igneos.systems/";

/** Product support contact. */
export const SUPPORT_EMAIL = "principal@igneos.systems";

/** MCP protocol version requested by the built-in diagnostics. */
export const DISCOVERY_PROTOCOL_VERSION = "2025-11-25";

/** Largest JSON-RPC message accepted on stdin, in bytes. */
export const MAX_REQUEST_BYTES = 1_048_576;

/** Largest HTTP response body accepted from the remote endpoint, in bytes. */
export const MAX_RESPONSE_BYTES = 8 * 1_048_576;

/** Deadline for discovery and unsigned requests, in milliseconds. */
export const UNSIGNED_DEADLINE_MS = 30_000;

/** Deadline for a signed (paid) tool call, in milliseconds. */
export const SIGNED_DEADLINE_MS = 90_000;

/** Tool calls allowed in flight at once. */
export const MAX_CONCURRENCY = 4;

/** Total attempts for a retryable discovery request. */
export const MAX_ATTEMPTS = 3;

/** First retry delay in milliseconds; doubles on each further attempt. */
export const RETRY_BASE_MS = 250;

/** Longest single retry delay in milliseconds. */
export const RETRY_CAP_MS = 4_000;

/** Pages of `tools/list` followed by the built-in diagnostics. */
export const MAX_PAGES = 20;

/** How long a cached tool list is reused by `--list-tools`, in milliseconds. */
export const CACHE_TTL_MS = 300_000;

/** Lowest per-call price in the Igneos catalog, in USDC. */
export const MIN_PRICE_USDC = "0.002";

/** USDC uses six decimal places on every supported network. */
export const USDC_DECIMALS = 6;

/** CAIP-2 identifier of Base mainnet, the default settlement network. */
export const BASE_NETWORK = "eip155:8453";

/** Native USDC contract on Base mainnet. */
export const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

/** Public Base JSON-RPC endpoint used only by the optional balance read. */
export const BASE_RPC = "https://mainnet.base.org";

/** Request metadata key that carries a signed x402 payment. */
export const PAYMENT_META = "x402/payment";

/** Result metadata key that carries the settlement receipt. */
export const RECEIPT_META = "x402/payment-response";

/** Result metadata key under which this transport adds onboarding guidance. */
export const ONBOARDING_META = "igneos/onboarding";

/** Environment variable names read by this transport. Values are never logged. */
export const ENV = {
  /** Only whether it is set is checked. The value is never used, logged or sent. */
  payerKey: "IGNEOS_PAYER_KEY",
  /** Per-call spending ceiling in USDC, enforced before a signed call is sent. */
  maxPrice: "IGNEOS_MAX_PRICE_USDC",
  /** Optional public wallet address for the read-only balance check. */
  payerAddress: "IGNEOS_PAYER_ADDRESS",
  /** Set to `off` to pass payment challenges through without added guidance. */
  onboarding: "IGNEOS_ONBOARDING",
} as const;
