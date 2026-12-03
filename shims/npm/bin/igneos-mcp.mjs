#!/usr/bin/env node
import { run, onboarding } from '../lib/bridge.mjs';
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
const ACTIONS = ['--doctor', '--list-tools', '--check-wallet', '--help', '--version'];
const USAGE = `igneos-mcp ${version} - local stdio MCP transport for ${ENDPOINT}

Usage:
  igneos-mcp                      Run as an MCP stdio server (newline-delimited JSON-RPC 2.0)
  igneos-mcp --doctor             Initialize and list tools; report health. Never purchases.
  igneos-mcp --list-tools [--refresh]
                                  Print all tools with x402 prices (cached 5 minutes)
  igneos-mcp --check-wallet       Show payment configuration presence and onboarding steps
  igneos-mcp --help | --version

Tool calls are paid per call in USDC via x402 (from $0.002). This transport
never reads keys or signs; a payment-capable client supplies the signed
payload in params._meta["x402/payment"]. Docs: https://igneos.systems/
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
  const action = args.find(a => ACTIONS.includes(a));
  if (!action || args.some(a => ![...ACTIONS, '--refresh'].includes(a))) {
    process.stderr.write(USAGE); process.exitCode = 2; return;
  }
  if (action === '--help') { process.stdout.write(USAGE); return; }
  if (action === '--version') { process.stdout.write(version + '\n'); return; }
  if (action === '--check-wallet') {
    console.log(JSON.stringify({payerKeyConfigured: !!process.env.IGNEOS_PAYER_KEY,
      priceCeilingConfigured: !!process.env.IGNEOS_MAX_PRICE_USDC,
      priceCeilingUSDC: process.env.IGNEOS_MAX_PRICE_USDC ?? null,
      balanceVerified: false, transportSigns: false, onboarding: onboarding()}, null, 2));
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
    paymentConfigured: !!process.env.IGNEOS_PAYER_KEY, paidProbe: false}, null, 2));
}

if (args.length) {
  try { await diagnostics(); }
  catch (e) { process.stderr.write('Igneos diagnostics failed: ' + e.message + '\n'); process.exitCode = 1; }
} else {
  await run();
}
