#!/usr/bin/env node
import { run, onboarding, makeBridge, send } from '../lib/bridge.mjs';
import { loadPayer, keyFile, journalFile, usdcBalance, fromAtomic, createWallet,
  DEFAULT_MAX_PRICE_USDC, DEFAULT_SESSION_BUDGET_USDC } from '../lib/payer.mjs';
import { discover, priceRange, ENDPOINT } from '../lib/discovery.mjs';
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';

const { version } = createRequire(import.meta.url)('../package.json');
const args = process.argv.slice(2);
const cacheDir = join(homedir(), '.cache', 'igneos-mcp');
const cacheFile = join(cacheDir, 'tools.json');
const CACHE_TTL = 300000;
const ACTIONS = ['--doctor', '--list-tools', '--check-wallet', '--wallet-new', '--buy', '--quote', '--help', '--version'];
const USAGE = `igneos-mcp ${version} - local stdio MCP server for ${ENDPOINT}

Usage:
  igneos-mcp                      Run as an MCP stdio server (newline-delimited JSON-RPC 2.0)
  igneos-mcp --doctor             Initialize and list tools; report health. Never purchases.
  igneos-mcp --list-tools [--refresh]
                                  Print all tools with x402 prices (cached 5 minutes)
  igneos-mcp --wallet-new         Create a dedicated payer wallet on this machine; print its address
  igneos-mcp --check-wallet       Show the payer address, limits and USDC balance. Never purchases.
  igneos-mcp --quote <tool> '<json arguments>'
                                  Get exact live payment terms; never reads a payer key or signs
  igneos-mcp --buy <tool> '<json arguments>'
                                  Make one paid call from the payer wallet and print the result
  igneos-mcp --help | --version

Tool calls are paid per call in USDC via x402 (from $0.002). With a payer
wallet on this machine, calls are signed locally within your limits:
  IGNEOS_MAX_PRICE_USDC           per-call ceiling (default ${DEFAULT_MAX_PRICE_USDC})
  IGNEOS_SESSION_BUDGET_USDC      total per server run (default ${DEFAULT_SESSION_BUDGET_USDC})
  IGNEOS_NETWORK                  base (default) or polygon
  IGNEOS_TOOLS                    list only some families, e.g. base,solana,domain
  IGNEOS_AUTOPAY=off              never sign; return quotes only
The key stays in ${keyFile()} and is never sent anywhere.
Without a payer wallet the server returns quotes and forwards payments signed
by your own client in params._meta["x402/payment"]. Docs: https://igneos.systems/
`;

async function readCache() {
  try {
    const c = JSON.parse(await readFile(cacheFile, 'utf8'));
    if (Date.now() - c.fetchedAt < CACHE_TTL && Array.isArray(c.tools)) return c;
  } catch {}
  return null;
}
async function writeCache(data) {
  try {
    await mkdir(cacheDir, {recursive:true, mode:0o700});
    const tmp = `${cacheFile}.${process.pid}`;
    await writeFile(tmp, JSON.stringify(data), {mode:0o600, flag:'wx'});
    await rename(tmp, cacheFile);
  } catch {}
}

async function diagnostics() {
  const action = args[0];
  // Fail closed on mixed actions or extra arguments before opening a wallet or a connection.
  const valid = ACTIONS.includes(action) && ((action === '--buy' || action === '--quote')
    ? (args.length === 2 || args.length === 3)
    : action === '--list-tools'
      ? (args.length === 1 || (args.length === 2 && args[1] === '--refresh'))
      : args.length === 1);
  if (!valid) {
    process.stderr.write(USAGE); process.exitCode = 2; return;
  }
  if (action === '--help') { process.stdout.write(USAGE); return; }
  if (action === '--version') { process.stdout.write(version + '\n'); return; }
  if (action === '--wallet-new') {
    const made = createWallet();
    if (!made.created) {
      process.stderr.write(`${made.note} Address: ${made.address}. Run --check-wallet to see its balance.\n`);
      process.exitCode = 1; return;
    }
    console.log(JSON.stringify({...made, next: 'Run --check-wallet to confirm the balance. A running MCP server picks the wallet up without a restart.'}, null, 2));
    return;
  }
  if (action === '--check-wallet') {
    let payer = null, problem = null;
    try { payer = loadPayer(); } catch (e) { problem = e.message; }
    const report = {payerConfigured: !!payer, problem, address: payer?.address ?? null,
      network: payer?.network.caip2 ?? null,
      perCallLimitUSDC: payer ? fromAtomic(payer.ceiling) : null,
      sessionBudgetUSDC: payer ? fromAtomic(payer.budget) : null,
      signsLocally: !!payer, balanceVerified: false, usdcBalance: null, callsAtMinimumPrice: null,
      paymentJournal: journalFile()};
    if (payer) {
      try {
        const balance = await usdcBalance(payer.address, payer.network);
        Object.assign(report, {balanceVerified: true, usdcBalance: fromAtomic(balance), callsAtMinimumPrice: String(balance / 2000n)});
      } catch (e) { report.balanceNote = 'Balance not read: ' + e.message; }
    } else report.onboarding = onboarding();
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  if (action === '--buy' || action === '--quote') {
    const [tool, rawArgs = '{}'] = args.slice(1);
    let toolArgs;
    try { toolArgs = JSON.parse(rawArgs); } catch { toolArgs = null; }
    if (!tool || !/^[a-z0-9_]{1,96}$/.test(tool) || !toolArgs || typeof toolArgs !== 'object' || Array.isArray(toolArgs)) {
      process.stderr.write(USAGE); process.exitCode = 2; return;
    }
    const quoteOnly = action === '--quote';
    // Explicit quote mode must work even with a funded or malformed payer key.
    const payer = quoteOnly ? null : loadPayer();
    if (!quoteOnly && !payer) { process.stderr.write('No payer wallet on this machine. Run: igneos-mcp --wallet-new\n'); process.exitCode = 1; return; }
    const handle = makeBridge(send, process.env, payer);
    const call = async (id, method, params) => JSON.parse(await handle(JSON.stringify({jsonrpc:'2.0', id, method, params})));
    const init = await call(1, 'initialize', {protocolVersion:'2025-11-25', capabilities:{}, clientInfo:{name:'igneos-mcp-cli', version}});
    if (!init.result) throw new Error(init.error?.message || 'initialize failed');
    await handle(JSON.stringify({jsonrpc:'2.0', method:'notifications/initialized'}));
    const reply = await call(2, 'tools/call', {name: tool, arguments: toolArgs});
    const result = reply.result ?? {};
    if (quoteOnly) {
      const quote = result.structuredContent;
      const validQuote = !reply.error && result.isError === true && quote?.x402Version === 2 &&
        Array.isArray(quote.accepts) && quote.accepts.length > 0;
      console.log(JSON.stringify({ok: validQuote, paid: false, quote: validQuote ? quote : null,
        error: validQuote ? null : (reply.error?.message ?? 'No valid x402 V2 quote returned')}, null, 2));
      if (!validQuote) process.exitCode = 1;
      return;
    }
    console.log(JSON.stringify({ok: result.isError !== true && !reply.error, payment: result._meta?.['igneos/payment'] ?? null,
      receipt: result._meta?.['x402/payment-response'] ?? null,
      result: result.structuredContent ?? result.content ?? reply.error ?? null}, null, 2));
    if (result.isError === true || reply.error) process.exitCode = 1;
    return;
  }
  let data = action === '--list-tools' && !args.includes('--refresh') ? await readCache() : null;
  const cached = Boolean(data);
  if (!data) {
    data = await discover(undefined, version);
    await writeCache(data);
  }
  if (action === '--list-tools') {
    console.log(JSON.stringify({endpoint: data.endpoint, cached, truncated: data.truncated,
      tools: data.tools.map(t => ({name: t.name, title: t.title ?? null, description: t.description ?? '',
        priceUSDC: t._meta?.['x402/price']?.usd ?? null, network: t._meta?.['x402/price']?.network ?? null,
        inputSchema: t.inputSchema}))}, null, 2));
    return;
  }
  console.log(JSON.stringify({ok: true, version, node: process.version, endpoint: data.endpoint,
    protocolVersion: data.protocolVersion, server: data.server?.name ?? null,
    toolCount: data.tools.length, pages: data.pages, truncated: data.truncated,
    prices: priceRange(data.tools), latencyMs: data.latencyMs,
    paymentConfigured: (() => { try { return !!loadPayer(); } catch { return false; } })(), paidProbe: false}, null, 2));
}

if (args.length) {
  try { await diagnostics(); }
  catch (e) { process.stderr.write('Igneos diagnostics failed: ' + e.message + '\n'); process.exitCode = 1; }
} else {
  await run();
}
