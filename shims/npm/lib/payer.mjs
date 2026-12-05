// Optional local payer: turns an Igneos x402 quote into a signed USDC authorization,
// inside limits the user sets. Off unless a payer key is configured on this machine.

import { readFileSync, appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { parseKey, addressOf, signTransfer, freshNonce, newKey, keyHex } from './signer.mjs';

export const ORIGIN = 'https://igneos.systems/';
export const NETWORKS = {
  base: { label: 'Base', caip2: 'eip155:8453', chainId: 8453, asset: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', rpc: 'https://mainnet.base.org' },
  polygon: { label: 'Polygon', caip2: 'eip155:137', chainId: 137, asset: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', rpc: 'https://polygon-rpc.com' },
};
export const DEFAULT_MAX_PRICE_USDC = '0.05';
export const DEFAULT_SESSION_BUDGET_USDC = '0.50';
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export const configDir = (env = process.env) => env.IGNEOS_CONFIG_DIR || join(homedir(), '.config', 'igneos-mcp');
export const keyFile = (env = process.env) => env.IGNEOS_PAYER_KEY_FILE || join(configDir(env), 'payer.key');
export const journalFile = (env = process.env) => join(configDir(env), 'payments.jsonl');

// USDC has six decimals. Integer arithmetic only.
export function toAtomic(raw) {
  if (typeof raw !== 'string' || !/^\d{1,12}(?:\.\d{1,6})?$/.test(raw)) throw new Error('not a plain USDC amount');
  const [whole, fraction = ''] = raw.split('.');
  return BigInt(whole) * 1000000n + BigInt(fraction.padEnd(6, '0'));
}
export function fromAtomic(units) {
  const text = units.toString().padStart(7, '0');
  return `${text.slice(0, -6)}.${text.slice(-6)}`.replace(/0+$/, '').replace(/\.$/, '') || '0';
}

export class PaymentRefused extends Error {
  constructor(reason, detail) { super(detail); this.reason = reason; }
}

// Returns null when no payer is configured. Throws when a configured payer is unusable,
// so a typo never silently disables the limits.
export function loadPayer(env = process.env, read = path => readFileSync(path, 'utf8')) {
  if ((env.IGNEOS_AUTOPAY || '').toLowerCase() === 'off') return null;
  let raw = env.IGNEOS_PAYER_KEY;
  if (!raw) {
    try { raw = read(keyFile(env)); }
    catch (error) { if (env.IGNEOS_PAYER_KEY_FILE) throw new Error('IGNEOS_PAYER_KEY_FILE cannot be read'); return null; }
  }
  const key = parseKey(raw);
  const network = NETWORKS[(env.IGNEOS_NETWORK || 'base').toLowerCase()];
  if (!network) throw new Error('IGNEOS_NETWORK must be base or polygon');
  let ceiling, budget;
  try { ceiling = toAtomic(env.IGNEOS_MAX_PRICE_USDC || DEFAULT_MAX_PRICE_USDC); }
  catch { throw new Error('IGNEOS_MAX_PRICE_USDC must be a plain USDC amount such as 0.05'); }
  try { budget = toAtomic(env.IGNEOS_SESSION_BUDGET_USDC || DEFAULT_SESSION_BUDGET_USDC); }
  catch { throw new Error('IGNEOS_SESSION_BUDGET_USDC must be a plain USDC amount such as 0.50'); }
  return { key, address: addressOf(key), network, ceiling, budget, spent: 0n };
}

// Create the dedicated payer wallet unless one exists. Returns only public facts, never the key.
export function createWallet(env = process.env) {
  const file = keyFile(env);
  const fund = 'Send a small amount of native USDC on Base to this address. No ETH is needed.';
  if (env.IGNEOS_PAYER_KEY) return { created: false, address: addressOf(parseKey(env.IGNEOS_PAYER_KEY)), note: 'A payer key is already set in IGNEOS_PAYER_KEY.' };
  const key = newKey();
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  try { writeFileSync(file, keyHex(key) + '\n', { mode: 0o600, flag: 'wx' }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    return { created: false, address: addressOf(parseKey(readFileSync(file, 'utf8'))), keyFile: file, fund, note: 'A payer wallet already exists; it was not changed.' };
  }
  return { created: true, address: addressOf(key), keyFile: file, fund,
    limits: { perCallUSDC: env.IGNEOS_MAX_PRICE_USDC || DEFAULT_MAX_PRICE_USDC, perSessionUSDC: env.IGNEOS_SESSION_BUDGET_USDC || DEFAULT_SESSION_BUDGET_USDC },
    warning: 'Anyone who can read the key file can spend this wallet. Keep only small amounts in it.' };
}

// Public facts about the payer for the user or the agent. Never includes the key.
export async function walletStatus(payer, env = process.env, fetchImpl = fetch) {
  if (!payer) return { configured: false, autopay: (env.IGNEOS_AUTOPAY || '').toLowerCase() === 'off' ? 'off' : 'on',
    next: 'No payer wallet on this machine. With the user\'s agreement call igneos_wallet_create, then have them send a little native USDC on Base to the address it returns.' };
  const status = { configured: true, address: payer.address, network: payer.network.caip2,
    perCallLimitUSDC: fromAtomic(payer.ceiling), sessionBudgetUSDC: fromAtomic(payer.budget), sessionSpentUSDC: fromAtomic(payer.spent),
    usdcBalance: null, callsAtMinimumPrice: null };
  try {
    const balance = await usdcBalance(payer.address, payer.network, fetchImpl);
    status.usdcBalance = fromAtomic(balance); status.callsAtMinimumPrice = String(balance / 2000n);
    if (balance < 2000n) status.next = `Send native USDC on ${payer.network.label} to ${payer.address}. One dollar covers up to 500 calls at the lowest price.`;
  } catch (error) { status.balanceNote = 'Balance not read: ' + error.message; }
  return status;
}

// Pick and check the terms this payer may sign. Throws PaymentRefused; never signs.
export function selectTerms(challenge, payer) {
  if (!challenge || typeof challenge !== 'object' || challenge.x402Version !== 2 || !Array.isArray(challenge.accepts))
    throw new PaymentRefused('unreadable_quote', 'The payment terms could not be read.');
  const url = challenge.resource?.url;
  if (typeof url !== 'string' || !url.startsWith(ORIGIN))
    throw new PaymentRefused('foreign_resource', 'The quote is not for an Igneos Systems product.');
  const accepted = challenge.accepts.find(a => a && a.scheme === 'exact' && a.network === payer.network.caip2);
  if (!accepted)
    throw new PaymentRefused('network_not_offered', `This product does not offer ${payer.network.label} USDC.`);
  if (typeof accepted.asset !== 'string' || accepted.asset.toLowerCase() !== payer.network.asset.toLowerCase())
    throw new PaymentRefused('unexpected_asset', `The quote is not in native ${payer.network.label} USDC.`);
  if (typeof accepted.payTo !== 'string' || !ADDRESS.test(accepted.payTo))
    throw new PaymentRefused('unreadable_quote', 'The quote has no valid recipient.');
  if (typeof accepted.amount !== 'string' || !/^[1-9]\d{0,11}$/.test(accepted.amount))
    throw new PaymentRefused('unreadable_quote', 'The quote has no valid amount.');
  if (accepted.extra?.name !== 'USD Coin' || accepted.extra?.version !== '2')
    throw new PaymentRefused('unexpected_asset', 'The quote does not use the expected USDC signing domain.');
  const timeout = accepted.maxTimeoutSeconds;
  if (!Number.isInteger(timeout) || timeout < 15 || timeout > 600)
    throw new PaymentRefused('unreadable_quote', 'The quote has no usable validity window.');
  const amount = BigInt(accepted.amount);
  if (amount > payer.ceiling)
    throw new PaymentRefused('over_price_ceiling',
      `The price is ${fromAtomic(amount)} USDC, above your per-call limit of ${fromAtomic(payer.ceiling)} USDC (IGNEOS_MAX_PRICE_USDC).`);
  if (payer.spent + amount > payer.budget)
    throw new PaymentRefused('over_session_budget',
      `This ${fromAtomic(amount)} USDC call would pass your session budget of ${fromAtomic(payer.budget)} USDC (IGNEOS_SESSION_BUDGET_USDC); ${fromAtomic(payer.spent)} USDC is already spent.`);
  return { accepted, amount, resource: challenge.resource };
}

// Sign the selected terms. `now` is unix seconds.
export function buildPayment(payer, terms, now = Math.floor(Date.now() / 1000), nonce = freshNonce()) {
  const { accepted, resource } = terms;
  const authorization = {
    from: payer.address,
    to: accepted.payTo,
    value: accepted.amount,
    validAfter: String(now - 5),
    validBefore: String(now + Math.max(10, accepted.maxTimeoutSeconds - 5)),
    nonce,
  };
  const signature = signTransfer(payer.key,
    { name: accepted.extra.name, version: accepted.extra.version, chainId: payer.network.chainId, verifyingContract: accepted.asset },
    authorization);
  return { x402Version: 2, resource, accepted, payload: { signature, authorization } };
}

// Append-only local record, so an uncertain outcome can be reconciled later. Never holds the key.
export function journal(entry, env = process.env) {
  try {
    mkdirSync(configDir(env), { recursive: true, mode: 0o700 });
    appendFileSync(journalFile(env), JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n', { mode: 0o600 });
  } catch {}
}

// Read-only USDC balance of a public address. One eth_call to the network's public endpoint.
export async function usdcBalance(address, network, fetchImpl = fetch) {
  if (!ADDRESS.test(address)) throw new Error('not a valid address');
  const response = await fetchImpl(network.rpc, {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call',
      params: [{ to: network.asset, data: '0x70a08231' + address.slice(2).toLowerCase().padStart(64, '0') }, 'latest'] }),
  });
  if (response.status !== 200) throw new Error(`balance endpoint answered HTTP ${response.status}`);
  const text = await response.text();
  if (text.length > 4096) throw new Error('balance response too large');
  const parsed = JSON.parse(text);
  if (typeof parsed?.result !== 'string' || !/^0x[0-9a-fA-F]{1,64}$/.test(parsed.result)) throw new Error('balance endpoint returned no balance');
  return BigInt(parsed.result);
}
