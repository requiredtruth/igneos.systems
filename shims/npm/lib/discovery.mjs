import { makeBridge } from './bridge.mjs';

export const ENDPOINT = 'https://igneos.systems/mcp.php';
export const MAX_PAGES = 20;

// Read-only discovery: initialize, then follow tools/list cursors up to MAX_PAGES.
// Never calls tools/call, so it can never trigger a payment.
export async function discover(handle = makeBridge(), clientVersion = '0.0.0') {
  let id = 0;
  const call = async (method, params = {}) => {
    const raw = await handle(JSON.stringify({jsonrpc:'2.0', id: ++id, method, params}));
    return JSON.parse(raw);
  };
  const started = Date.now();
  const init = await call('initialize', {protocolVersion:'2025-11-25', capabilities:{},
    clientInfo:{name:'igneos-mcp-cli', version:clientVersion}});
  if (!init.result) throw new Error(init.error?.message || 'initialize failed');
  await handle(JSON.stringify({jsonrpc:'2.0', method:'notifications/initialized'}));
  const tools = [];
  let cursor, pages = 0;
  do {
    const list = await call('tools/list', cursor ? {cursor} : {});
    if (!Array.isArray(list.result?.tools)) throw new Error(list.error?.message || 'tools/list failed');
    tools.push(...list.result.tools);
    cursor = typeof list.result.nextCursor === 'string' && list.result.nextCursor ? list.result.nextCursor : undefined;
    pages++;
  } while (cursor && pages < MAX_PAGES);
  return {
    endpoint: ENDPOINT,
    protocolVersion: init.result.protocolVersion,
    server: init.result.serverInfo ?? null,
    tools,
    pages,
    truncated: Boolean(cursor),
    latencyMs: Date.now() - started,
    fetchedAt: Date.now(),
  };
}

// Lowest and highest advertised per-call price in USDC, from tool _meta only.
function positiveAtomicPrice(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const raw = String(value);
  if (!/^\d+(?:\.\d{1,6})?$/.test(raw)) return null;
  const [whole, fraction = ''] = raw.split('.');
  const atomic = BigInt(whole) * 1000000n + BigInt(fraction.padEnd(6, '0'));
  return atomic > 0n ? atomic : null;
}

function formatPrice(atomic) {
  const whole = atomic / 1000000n;
  const fraction = String(atomic % 1000000n).padStart(6, '0').replace(/0+$/, '').padEnd(3, '0');
  return `${whole}.${fraction}`;
}

export function priceRange(tools) {
  let min = null, max = null, priced = 0;
  for (const tool of tools) {
    const price = positiveAtomicPrice(tool?._meta?.['x402/price']?.usd);
    if (price === null) continue;
    if (min === null || price < min) min = price;
    if (max === null || price > max) max = price;
    priced++;
  }
  return priced ? {minUSDC: formatPrice(min), maxUSDC: formatPrice(max), priced} : null;
}
