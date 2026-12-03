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
export function priceRange(tools) {
  const prices = tools.map(t => Number(t?._meta?.['x402/price']?.usd)).filter(Number.isFinite);
  if (!prices.length) return null;
  return {minUSDC: Math.min(...prices).toFixed(3), maxUSDC: Math.max(...prices).toFixed(3), priced: prices.length};
}
