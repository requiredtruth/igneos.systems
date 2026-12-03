/**
 * Onboarding guidance returned when a tool call needs a payment that the
 * caller has not supplied or that the payment network did not accept.
 *
 * The guidance is written for an AI agent to read and relay to the person who
 * runs it. It never asks for a key and never claims that anything was charged.
 *
 * @module
 */

import { BASE_NETWORK, DOCS_URL, ENV, MIN_PRICE_USDC, PAYMENT_META, SUPPORT_EMAIL, USDC_DECIMALS } from "./constants.ts";
import { isObject, type JsonObject } from "./jsonrpc.ts";

/** Reads one environment variable; returns `undefined` when unset or unreadable. */
export type EnvReader = (name: string) => string | undefined;

/** One payment option taken from the server's x402 challenge. */
export interface PaymentOption {
  /** CAIP-2 network identifier, for example `eip155:8453`. */
  network: string;
  /** Plain network name. */
  networkName: string;
  /** Exact price in atomic units (USDC has six decimals). */
  amountAtomic: string;
  /** Exact price in USDC. */
  amountUSDC: string;
  /** Token contract or mint address. */
  asset: string;
  /** Recipient address stated by the server. */
  payTo: string;
}

/** One setting the person who runs the agent needs to configure. */
export interface OnboardingSetting {
  /** Environment variable name. */
  name: string;
  /** Where the value belongs. */
  where: string;
  /** What it does. */
  purpose: string;
  /** An example value, when showing one is safe. */
  example: string | null;
}

/** Why the guidance is being returned. */
export type OnboardingStage = "payment_required" | "payment_not_accepted" | "over_spending_ceiling" | "setup";

/** Structured onboarding guidance, also placed in `result._meta["igneos/onboarding"]`. */
export interface Onboarding {
  /** Stable machine-readable code. */
  code: "X402_PAYMENT_REQUIRED";
  /** Why this guidance was produced. */
  stage: OnboardingStage;
  /** One-sentence summary. */
  summary: string;
  /** Whether this transport knows of any charge for the call. Always `false`: it never pays. */
  chargedByThisTransport: false;
  /** Settlement currency. */
  currency: "USDC";
  /** Lowest per-call price in the catalog, in USDC. */
  minimumPriceUSDC: string;
  /** Exact price of this call on the default network, when the server quoted one. */
  quotedPriceUSDC: string | null;
  /** Every payment option the server offered for this call. */
  options: PaymentOption[];
  /** Local payment configuration, by presence only. */
  wallet: {
    payerKeyConfigured: boolean;
    priceCeilingUSDC: string | null;
    quoteWithinCeiling: boolean | null;
  };
  /** This transport never signs. */
  automaticSigning: false;
  /** The server's reason when a supplied payment was not accepted. */
  serverReason: string | null;
  /** Numbered steps for the person who runs the agent. */
  steps: string[];
  /** The settings named in the steps, in a form an agent can turn into a configuration block. */
  settings: OnboardingSetting[];
  /** How to repeat the call once a payment can be signed. */
  retry: string;
  /** Product documentation. */
  docs: string;
  /** Product support contact. */
  support: string;
}

const NETWORK_NAMES: Record<string, string> = {
  "eip155:8453": "Base",
  "eip155:137": "Polygon",
  "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp": "Solana",
};

/** Convert an atomic USDC amount to a decimal string without floating point. */
export function atomicToUSDC(atomic: string): string | null {
  if (!/^\d{1,30}$/.test(atomic)) return null;
  const padded = atomic.padStart(USDC_DECIMALS + 1, "0");
  const whole = padded.slice(0, -USDC_DECIMALS).replace(/^0+(?=\d)/, "");
  const fraction = padded.slice(-USDC_DECIMALS).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

/** Convert a decimal USDC string to atomic units. Returns `null` unless it is a plain positive amount. */
export function usdcToAtomic(value: string): bigint | null {
  const match = /^(\d{1,12})(?:\.(\d{1,6}))?$/.exec(value.trim());
  if (!match) return null;
  const atomic = BigInt(match[1]) * 1_000_000n + BigInt((match[2] ?? "").padEnd(USDC_DECIMALS, "0"));
  return atomic > 0n ? atomic : null;
}

/** True when the value looks like an x402 payment challenge. */
export function isChallenge(value: unknown): value is JsonObject {
  return isObject(value) && Array.isArray(value.accepts) && value.accepts.length > 0 &&
    (typeof value.x402Version === "number" || typeof value.error === "string");
}

/** Read the payment options out of an x402 challenge. Unknown shapes are skipped. */
export function paymentOptions(challenge: unknown): PaymentOption[] {
  if (!isObject(challenge) || !Array.isArray(challenge.accepts)) return [];
  const options: PaymentOption[] = [];
  for (const entry of challenge.accepts) {
    if (!isObject(entry)) continue;
    const { network, asset, payTo } = entry;
    const amount = typeof entry.amount === "string" ? entry.amount : typeof entry.maxAmountRequired === "string" ? entry.maxAmountRequired : null;
    if (typeof network !== "string" || typeof asset !== "string" || typeof payTo !== "string" || amount === null) continue;
    const amountUSDC = atomicToUSDC(amount);
    if (amountUSDC === null) continue;
    options.push({ network, networkName: NETWORK_NAMES[network] ?? network, amountAtomic: amount, amountUSDC, asset, payTo });
  }
  return options;
}

/** Read the configured per-call ceiling. Returns `null` when unset; `"invalid"` when unreadable as an amount. */
export function priceCeiling(env: EnvReader): { text: string; atomic: bigint } | "invalid" | null {
  const raw = env(ENV.maxPrice);
  if (raw === undefined || raw.trim() === "") return null;
  const atomic = usdcToAtomic(raw);
  return atomic === null ? "invalid" : { text: raw.trim(), atomic };
}

/** Whether guidance should be added to payment challenges (on unless `IGNEOS_ONBOARDING=off`). */
export function onboardingEnabled(env: EnvReader): boolean {
  return (env(ENV.onboarding) ?? "").trim().toLowerCase() !== "off";
}

function callsPerDollar(amountUSDC: string): string | null {
  const atomic = usdcToAtomic(amountUSDC);
  if (atomic === null) return null;
  return (1_000_000n / atomic).toString();
}

/**
 * Build the onboarding guidance.
 *
 * @param stage Why the guidance is returned.
 * @param env Environment reader; only the presence of the payer key is checked.
 * @param challenge The server's x402 challenge, when there is one.
 * @returns Structured guidance.
 */
export function buildOnboarding(stage: OnboardingStage, env: EnvReader, challenge?: unknown): Onboarding {
  const options = paymentOptions(challenge);
  const preferred = options.find((o) => o.network === BASE_NETWORK) ?? options[0];
  const quoted = preferred?.amountUSDC ?? null;
  const ceiling = priceCeiling(env);
  const keyConfigured = (env(ENV.payerKey) ?? "") !== "";
  let within: boolean | null = null;
  if (ceiling !== null && ceiling !== "invalid" && preferred) {
    within = BigInt(preferred.amountAtomic) <= ceiling.atomic;
  }
  const serverReason = isObject(challenge) && typeof challenge.error === "string" ? challenge.error : null;

  const priceText = quoted ? `${quoted} USDC` : `from ${MIN_PRICE_USDC} USDC`;
  const per = callsPerDollar(quoted ?? MIN_PRICE_USDC);
  const budgetHint = per ? ` One USDC covers ${per} calls at ${quoted ?? MIN_PRICE_USDC} USDC each.` : "";

  const summaries: Record<OnboardingStage, string> = {
    payment_required: `This Igneos tool costs ${priceText} per call, paid in USDC through x402. No payment was attached, so nothing was run.`,
    payment_not_accepted: `The attached payment was not accepted${
      serverReason ? ` (${serverReason})` : ""
    }. Check the wallet's USDC balance and network, then sign a fresh quote.`,
    over_spending_ceiling: `The signed payment is above the configured ${ENV.maxPrice} ceiling, so the call was not sent.`,
    setup: `Igneos tools are paid per call in USDC through x402, from ${MIN_PRICE_USDC} USDC. Listing tools is not charged.`,
  };

  const steps: string[] = [];
  if (!keyConfigured) {
    steps.push(
      "Create a new wallet used only for agent spending. Any Base-compatible (EVM) wallet works. Do not reuse a personal wallet.",
      `Send a small amount of USDC on Base (network ${BASE_NETWORK}) to that wallet.${budgetHint}`,
      `In the MCP server entry for Igneos, add an "env" block with ${ENV.maxPrice} (the most you allow per call, for example 0.05). Give the new wallet's private key to your x402 signing client as ${ENV.payerKey} and keep it in that client's secret storage.`,
    );
  } else {
    steps.push(
      `${ENV.payerKey} is set. Confirm the wallet holds USDC on Base (network ${BASE_NETWORK}) and that your x402 signing client is the one calling this tool.`,
    );
  }
  if (ceiling === null) {
    if (keyConfigured) {
      steps.push(`Set ${ENV.maxPrice} to the most you allow per call, for example 0.05. This transport refuses to send a signed payment above it.`);
    }
  } else if (ceiling === "invalid") {
    steps.push(`${ENV.maxPrice} is not a plain USDC amount. Use a value such as 0.05.`);
  } else if (within === false) {
    steps.push(`This call costs ${priceText}, which is above ${ENV.maxPrice}=${ceiling.text}. Raise the ceiling only if you accept that price.`);
  }
  steps.push(
    `Call the tool through an x402-capable MCP client. It signs the exact quote and repeats the call with the signed payment in params._meta["${PAYMENT_META}"].`,
    `This transport only checks whether ${ENV.payerKey} is set. It never signs with it, logs it or sends it anywhere, and it never repeats a signed call. Never paste a private key into a chat.`,
    `Prices, networks and examples: ${DOCS_URL}`,
  );

  return {
    code: "X402_PAYMENT_REQUIRED",
    stage,
    summary: summaries[stage],
    chargedByThisTransport: false,
    currency: "USDC",
    minimumPriceUSDC: MIN_PRICE_USDC,
    quotedPriceUSDC: quoted,
    options,
    wallet: {
      payerKeyConfigured: keyConfigured,
      priceCeilingUSDC: ceiling === null || ceiling === "invalid" ? null : ceiling.text,
      quoteWithinCeiling: within,
    },
    automaticSigning: false,
    serverReason,
    steps,
    settings: [
      {
        name: ENV.maxPrice,
        where: 'the "env" block of the Igneos entry in the MCP client configuration',
        purpose: "The most USDC allowed for one call. A signed call above it is not sent.",
        example: "0.05",
      },
      {
        name: ENV.payerKey,
        where: "the secret storage of the x402 signing client, never a chat or a shared file",
        purpose: "The private key of the dedicated wallet. The signing client uses it; this transport only checks that it is set.",
        example: null,
      },
      {
        name: ENV.payerAddress,
        where: 'the "env" block of the Igneos entry, optional',
        purpose: "The wallet's public address, used only by --check-wallet to read the USDC balance on Base.",
        example: null,
      },
    ],
    retry: `Repeat the same tools/call with the signed x402 PaymentPayload in params._meta["${PAYMENT_META}"].`,
    docs: DOCS_URL,
    support: SUPPORT_EMAIL,
  };
}

/** Render the guidance as plain text for the calling agent. */
export function onboardingText(onboarding: Onboarding): string {
  const lines = [onboarding.summary, "", "Tell the person who runs you:"];
  onboarding.steps.forEach((step, index) => lines.push(`${index + 1}. ${step}`));
  if (onboarding.options.length > 1) {
    lines.push("", "Accepted networks for this call: " + onboarding.options.map((o) => `${o.networkName} (${o.amountUSDC} USDC)`).join(", ") + ".");
  }
  return lines.join("\n");
}
