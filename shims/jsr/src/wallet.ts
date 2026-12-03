/**
 * `--check-wallet`: report the local payment configuration and, when a public
 * wallet address is supplied, read its USDC balance on Base.
 *
 * Nothing here signs, pays or reads a private key. The balance read is one
 * `eth_call` to the public Base JSON-RPC endpoint and only happens when
 * `IGNEOS_PAYER_ADDRESS` holds a public address.
 *
 * @module
 */

import { BASE_NETWORK, BASE_RPC, BASE_USDC, ENV, MIN_PRICE_USDC } from "./constants.ts";
import { isObject } from "./jsonrpc.ts";
import { atomicToUSDC, buildOnboarding, type EnvReader, type Onboarding, priceCeiling, usdcToAtomic } from "./onboarding.ts";
import type { FetchLike } from "./transport.ts";

/** The result of `--check-wallet`. */
export interface WalletReport {
  /** Whether `IGNEOS_PAYER_KEY` is set. Its value is never reported. */
  payerKeyConfigured: boolean;
  /** The configured per-call ceiling in USDC, when valid. */
  priceCeilingUSDC: string | null;
  /** `null` when no ceiling is set; otherwise whether it is a plain USDC amount. */
  priceCeilingValid: boolean | null;
  /** The public address from `IGNEOS_PAYER_ADDRESS`, when valid. */
  payerAddress: string | null;
  /** `null` when no address is set; otherwise whether it is a valid EVM address. */
  payerAddressValid: boolean | null;
  /** True only when the balance was read from the network just now. */
  balanceVerified: boolean;
  /** USDC balance on Base, when verified. */
  usdcBalance: string | null;
  /** Network the balance was read on. */
  balanceNetwork: string | null;
  /** Calls the balance covers at the lowest catalog price, when verified. */
  callsAtMinimumPrice: string | null;
  /** Plain explanation of the balance result. */
  balanceNote: string;
  /** This transport never signs. */
  transportSigns: false;
  /** Setup steps for the person who runs the agent. */
  onboarding: Onboarding;
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

/** Build the `balanceOf(address)` call data for an ERC-20 token. */
export function balanceOfCallData(address: string): string {
  return "0x70a08231" + address.slice(2).toLowerCase().padStart(64, "0");
}

/**
 * Read the USDC balance of a public address on Base.
 *
 * @param address A 20-byte hex address.
 * @param fetchImpl `fetch` replacement, used by tests.
 * @returns The balance in atomic units.
 * @throws When the endpoint cannot be reached or answers unexpectedly.
 */
export async function readUsdcBalance(address: string, fetchImpl: FetchLike = (input, init) => fetch(input, init)): Promise<bigint> {
  if (!ADDRESS.test(address)) throw new Error("not a valid address");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetchImpl(BASE_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: BASE_USDC, data: balanceOfCallData(address) }, "latest"] }),
      redirect: "manual",
      signal: controller.signal,
    });
    if (response.status !== 200) throw new Error(`balance endpoint answered HTTP ${response.status}`);
    const text = await response.text();
    if (text.length > 4096) throw new Error("balance response too large");
    const parsed: unknown = JSON.parse(text);
    if (!isObject(parsed) || typeof parsed.result !== "string" || !/^0x[0-9a-fA-F]{1,64}$/.test(parsed.result)) {
      throw new Error("balance endpoint returned no balance");
    }
    return BigInt(parsed.result);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Produce the wallet report.
 *
 * @param env Environment reader.
 * @param fetchImpl `fetch` replacement, used by tests.
 * @returns Configuration presence, the optional verified balance and setup steps.
 */
export async function checkWallet(env: EnvReader, fetchImpl?: FetchLike): Promise<WalletReport> {
  const ceiling = priceCeiling(env);
  const rawAddress = (env(ENV.payerAddress) ?? "").trim();
  const addressValid = rawAddress === "" ? null : ADDRESS.test(rawAddress);
  const report: WalletReport = {
    payerKeyConfigured: (env(ENV.payerKey) ?? "") !== "",
    priceCeilingUSDC: ceiling === null || ceiling === "invalid" ? null : ceiling.text,
    priceCeilingValid: ceiling === null ? null : ceiling !== "invalid",
    payerAddress: addressValid ? rawAddress : null,
    payerAddressValid: addressValid,
    balanceVerified: false,
    usdcBalance: null,
    balanceNetwork: null,
    callsAtMinimumPrice: null,
    balanceNote: `Set ${ENV.payerAddress} to the wallet's public address to read its USDC balance on Base. No balance was checked.`,
    transportSigns: false,
    onboarding: buildOnboarding("setup", env),
  };
  if (addressValid === false) {
    report.balanceNote = `${ENV.payerAddress} is not a public wallet address (0x followed by 40 hex characters). Never put a private key in it.`;
    return report;
  }
  if (addressValid) {
    try {
      const balance = await readUsdcBalance(rawAddress, fetchImpl);
      const minimum = usdcToAtomic(MIN_PRICE_USDC) ?? 1n;
      report.balanceVerified = true;
      report.usdcBalance = atomicToUSDC(balance.toString());
      report.balanceNetwork = BASE_NETWORK;
      report.callsAtMinimumPrice = (balance / minimum).toString();
      report.balanceNote = balance === 0n
        ? "The wallet holds no USDC on Base. Fund it before making paid calls."
        : `Read from the public Base endpoint just now. Covers ${report.callsAtMinimumPrice} calls at ${MIN_PRICE_USDC} USDC.`;
    } catch {
      report.balanceNote = "The balance could not be read from the public Base endpoint. Nothing else was affected; try again later.";
    }
  }
  return report;
}
