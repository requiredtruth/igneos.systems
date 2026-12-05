import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBridge, toolFilter } from '../lib/bridge.mjs';
import { loadPayer, selectTerms, buildPayment, toAtomic, fromAtomic, PaymentRefused, NETWORKS } from '../lib/payer.mjs';

const KEY = '0'.repeat(63) + '1';
const ADDRESS = '0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf';
const PAY_TO = '0x505C88E6Dfa6e54b8851939dBEb5303c2080f816';
const offer = (amount = '2000', network = 'base') => ({ scheme: 'exact', network: NETWORKS[network].caip2, amount,
  asset: NETWORKS[network].asset, payTo: PAY_TO, maxTimeoutSeconds: 60, extra: { name: 'USD Coin', version: '2' } });
const quote = (accepts = [offer(), offer('2000', 'polygon')]) => ({ x402Version: 2, error: 'payment_required',
  resource: { url: 'https://igneos.systems/api/v1/crypto/hash-hmac.php', mimeType: 'application/json' }, accepts });
const noFile = () => { throw new Error('no file'); };
const payerFor = (env = {}) => loadPayer({ IGNEOS_PAYER_KEY: KEY, ...env }, noFile);
const reply = result => ({ status: 200, contentType: 'application/json', body: Buffer.from(JSON.stringify(result)) });
const refusal = (challenge, payer) => { try { selectTerms(challenge, payer); } catch (e) { assert.ok(e instanceof PaymentRefused); return e.reason; } return null; };

test('USDC amounts convert exactly', () => {
  assert.equal(toAtomic('0.002'), 2000n); assert.equal(toAtomic('12'), 12000000n); assert.equal(toAtomic('0.000001'), 1n);
  assert.equal(fromAtomic(2000n), '0.002'); assert.equal(fromAtomic(500000n), '0.5'); assert.equal(fromAtomic(0n), '0'); assert.equal(fromAtomic(12000000n), '12');
  for (const bad of ['1e-3', '-1', '0.0000001', '', ' 1', 'NaN']) assert.throws(() => toAtomic(bad));
});

test('no key means no payer; a key gets small default limits; bad settings fail loudly', () => {
  assert.equal(loadPayer({}, noFile), null);
  assert.equal(loadPayer({ IGNEOS_PAYER_KEY: KEY, IGNEOS_AUTOPAY: 'off' }, noFile), null);
  const payer = payerFor();
  assert.equal(payer.address, ADDRESS); assert.equal(payer.ceiling, 50000n); assert.equal(payer.budget, 500000n); assert.equal(payer.network.caip2, 'eip155:8453');
  assert.equal(loadPayer({}, () => KEY + '\n').address, ADDRESS);
  assert.equal(payerFor({ IGNEOS_NETWORK: 'Polygon' }).network.chainId, 137);
  assert.throws(() => payerFor({ IGNEOS_NETWORK: 'solana' }), /IGNEOS_NETWORK/);
  assert.throws(() => payerFor({ IGNEOS_MAX_PRICE_USDC: '5 cents' }), /IGNEOS_MAX_PRICE_USDC/);
  assert.throws(() => payerFor({ IGNEOS_SESSION_BUDGET_USDC: '1e3' }), /IGNEOS_SESSION_BUDGET_USDC/);
  assert.throws(() => loadPayer({ IGNEOS_PAYER_KEY: 'not a key' }, noFile));
  assert.throws(() => loadPayer({ IGNEOS_PAYER_KEY_FILE: '/missing' }, noFile), /cannot be read/);
});

test('terms are refused before signing unless they are exact Igneos USDC terms inside the limits', () => {
  const payer = payerFor();
  assert.equal(selectTerms(quote(), payer).amount, 2000n);
  assert.equal(selectTerms(quote(), payerFor({ IGNEOS_NETWORK: 'polygon' })).accepted.network, 'eip155:137');
  assert.equal(refusal({ ...quote(), x402Version: 1 }, payer), 'unreadable_quote');
  assert.equal(refusal({ ...quote(), resource: { url: 'https://igneos.systems.example.org/api' } }, payer), 'foreign_resource');
  assert.equal(refusal({ ...quote(), resource: { url: 'http://igneos.systems/api' } }, payer), 'foreign_resource');
  assert.equal(refusal(quote([offer('2000', 'polygon')]), payer), 'network_not_offered');
  assert.equal(refusal(quote([{ ...offer(), scheme: 'upto' }]), payer), 'network_not_offered');
  assert.equal(refusal(quote([{ ...offer(), asset: '0x' + '9'.repeat(40) }]), payer), 'unexpected_asset');
  assert.equal(refusal(quote([{ ...offer(), extra: { name: 'USD Coin', version: '1' } }]), payer), 'unexpected_asset');
  assert.equal(refusal(quote([{ ...offer(), payTo: '0x123' }]), payer), 'unreadable_quote');
  for (const amount of ['0', '02000', '-1', '2000.5', 2000, '1'.repeat(13)]) assert.equal(refusal(quote([{ ...offer(), amount }]), payer), 'unreadable_quote');
  assert.equal(refusal(quote([{ ...offer(), maxTimeoutSeconds: 5 }]), payer), 'unreadable_quote');
  assert.equal(refusal(quote([offer('50001')]), payer), 'over_price_ceiling');
  assert.equal(selectTerms(quote([offer('50000')]), payer).amount, 50000n);
  payer.spent = 499000n;
  assert.equal(refusal(quote(), payer), 'over_session_budget');
});

test('the payment authorizes exactly the quoted amount to the quoted recipient for about a minute', () => {
  const payer = payerFor();
  const payment = buildPayment(payer, selectTerms(quote(), payer), 1796438005, '0x' + '11'.repeat(32));
  assert.deepEqual(payment.payload.authorization, { from: ADDRESS, to: PAY_TO, value: '2000', validAfter: '1796438000', validBefore: '1796438060', nonce: '0x' + '11'.repeat(32) });
  // Same inputs as the first reference vector in signer.test.mjs.
  assert.equal(payment.payload.signature, '0x7f1f2c0a8af4dc846f0046f69fc6193ad907773f20a8fc85293196b28a6a17152c456ca6c71199c87155a429ed4112a5b9f501127665a1c6532bf542378a3d9a1b');
  assert.equal(payment.x402Version, 2); assert.deepEqual(payment.accepted, offer()); assert.equal(payment.resource.url, quote().resource.url);
  assert.equal(JSON.stringify(payment).includes(KEY), false);
});

// A stand-in server: quotes unsigned calls, then answers signed calls with `outcome`.
function shop(outcome, challenge = quote()) {
  const seen = [];
  const transport = async body => {
    const message = JSON.parse(body); seen.push(message);
    if (message.method !== 'tools/call') return reply({ jsonrpc: '2.0', id: message.id, result: {} });
    const payment = message.params?._meta?.['x402/payment'];
    if (!payment) return reply({ jsonrpc: '2.0', id: message.id, result: { isError: true, content: [{ type: 'text', text: 'quote' }], structuredContent: challenge } });
    return outcome(message, payment);
  };
  return { seen, transport };
}
const call = (bridge, id = 7, extra = {}) => bridge(JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'crypto_hash_hmac', arguments: { input: 'hello' }, ...extra } })).then(JSON.parse);

test('a quoted call is signed once, delivered, journaled and counted against the session budget', async () => {
  const records = [];
  const { seen, transport } = shop((message, payment) => reply({ jsonrpc: '2.0', id: message.id, result: {
    content: [{ type: 'text', text: '{"ok":true}' }], structuredContent: { ok: true },
    _meta: { 'x402/payment-response': { success: true, transaction: '0x' + 'cd'.repeat(32), network: payment.accepted.network } } } }));
  const payer = payerFor();
  const bridge = makeBridge(transport, {}, payer, entry => records.push(entry));
  const out = await call(bridge);
  assert.equal(seen.length, 2);
  assert.equal(seen[0].params._meta, undefined);
  const sent = seen[1].params._meta['x402/payment'];
  assert.equal(sent.payload.authorization.value, '2000'); assert.equal(sent.payload.authorization.from, ADDRESS); assert.equal(sent.payload.authorization.to, PAY_TO);
  assert.deepEqual(seen[1].params.arguments, { input: 'hello' }); assert.equal(seen[1].id, 7);
  assert.equal(out.result.structuredContent.ok, true); assert.equal(out.result.isError, undefined);
  const paid = out.result._meta['igneos/payment'];
  assert.equal(paid.state, 'paid'); assert.equal(paid.amountUSDC, '0.002'); assert.equal(paid.transaction, '0x' + 'cd'.repeat(32)); assert.equal(paid.sessionSpentUSDC, '0.002');
  assert.equal(out.result._meta['x402/payment-response'].success, true);
  assert.equal(payer.spent, 2000n);
  assert.deepEqual(records.map(r => r.state), ['authorized', 'paid']);
  assert.equal(JSON.stringify([out, records]).includes(KEY), false);
});

test('a refused payment is not counted, says why, and is never retried', async () => {
  const records = [];
  const { seen, transport } = shop(message => reply({ jsonrpc: '2.0', id: message.id, result: { isError: true,
    content: [{ type: 'text', text: 'refused' }], structuredContent: { ...quote(), error: 'verify_failed:insufficient_funds' } } }));
  const payer = payerFor();
  const out = await call(makeBridge(transport, {}, payer, entry => records.push(entry)));
  assert.equal(seen.length, 2); assert.equal(payer.spent, 0n);
  assert.equal(out.result._meta['igneos/payment'].state, 'refused'); assert.equal(out.result._meta['igneos/payment'].reason, 'verify_failed:insufficient_funds');
  assert.match(out.result.content.at(-1).text, /Not charged.*needs at least 0\.002 USDC on Base/);
  assert.deepEqual(records.map(r => r.state), ['authorized', 'refused']);
  const explicit = shop(message => reply({ jsonrpc: '2.0', id: message.id, result: { isError: true, content: [], structuredContent: { error: 'data_unavailable', charged: false } } }));
  const second = payerFor();
  assert.equal((await call(makeBridge(explicit.transport, {}, second, () => {}))).result._meta['igneos/payment'].state, 'refused');
  assert.equal(second.spent, 0n);
});

test('an uncertain outcome stays counted, is reported as unknown and is never retried', async () => {
  for (const outcome of [
    () => { throw new Error('socket closed'); },
    () => ({ status: 502, contentType: 'text/html', body: Buffer.from('bad gateway') }),
    message => reply({ jsonrpc: '2.0', id: message.id, result: { isError: true, content: [], structuredContent: { error: 'settlement_pending', charged: null, payment_state: 'unknown' } } }),
    () => reply({ jsonrpc: '2.0', id: 999, result: {} }),
  ]) {
    const records = [];
    const { seen, transport } = shop(outcome);
    const payer = payerFor();
    const out = await call(makeBridge(transport, {}, payer, entry => records.push(entry)));
    assert.equal(seen.length, 2);
    assert.equal(out.result.isError, true); assert.equal(out.result._meta['igneos/payment'].state, 'unknown');
    assert.equal(payer.spent, 2000n);
    assert.deepEqual(records.map(r => r.state), ['authorized', 'unknown']);
  }
});

test('limits stop a call before anything is signed or sent', async () => {
  for (const [challenge, env, reason] of [
    [quote([offer('80000')]), {}, 'over_price_ceiling'],
    [quote(), { IGNEOS_SESSION_BUDGET_USDC: '0.001' }, 'over_session_budget'],
    [quote([offer('2000', 'polygon')]), {}, 'network_not_offered'],
    [{ ...quote(), resource: { url: 'https://example.org/x' } }, {}, 'foreign_resource'],
  ]) {
    const records = [];
    const { seen, transport } = shop(() => { throw new Error('must not be reached'); }, challenge);
    const payer = payerFor(env);
    const out = await call(makeBridge(transport, {}, payer, entry => records.push(entry)));
    assert.equal(seen.length, 1); assert.equal(records.length, 0); assert.equal(payer.spent, 0n);
    assert.equal(out.result.isError, true); assert.equal(out.result._meta['igneos/payment'].state, 'not_sent'); assert.equal(out.result._meta['igneos/payment'].reason, reason);
    assert.match(out.result.content.at(-1).text, /^Not paid\./);
    assert.deepEqual(out.result.structuredContent, challenge);
  }
});

test('the session budget covers several calls and then stops', async () => {
  const { seen, transport } = shop(message => reply({ jsonrpc: '2.0', id: message.id, result: { content: [], structuredContent: { ok: true } } }));
  const payer = payerFor({ IGNEOS_SESSION_BUDGET_USDC: '0.005' });
  const bridge = makeBridge(transport, {}, payer, () => {});
  assert.equal((await call(bridge, 1)).result._meta['igneos/payment'].state, 'paid');
  assert.equal((await call(bridge, 2)).result._meta['igneos/payment'].sessionSpentUSDC, '0.004');
  assert.equal((await call(bridge, 3)).result._meta['igneos/payment'].reason, 'over_session_budget');
  assert.equal(seen.filter(m => m.params?._meta?.['x402/payment']).length, 2);
});

test('a payment the client already signed is forwarded untouched, and an HTTP 402 quote is paid the same way', async () => {
  const own = { x402Version: 2, accepted: { amount: '2000' }, payload: { signature: '0xclient' } };
  const { seen, transport } = shop(message => reply({ jsonrpc: '2.0', id: message.id, result: { content: [], structuredContent: { ok: true } } }));
  const payer = payerFor();
  await call(makeBridge(transport, {}, payer, () => {}), 3, { _meta: { 'x402/payment': own } });
  assert.equal(seen.length, 1); assert.deepEqual(seen[0].params._meta['x402/payment'], own); assert.equal(payer.spent, 0n);
  let calls = 0;
  const http402 = async body => {
    const message = JSON.parse(body); calls++;
    if (!message.params?._meta) return { status: 402, contentType: 'application/json', body: Buffer.from('{}'), paymentRequired: Buffer.from(JSON.stringify(quote())).toString('base64') };
    return reply({ jsonrpc: '2.0', id: message.id, result: { content: [], structuredContent: { ok: true } } });
  };
  const out = await call(makeBridge(http402, {}, payerFor(), () => {}));
  assert.equal(calls, 2); assert.equal(out.result._meta['igneos/payment'].state, 'paid');
});

test('without a payer the quote and onboarding are returned unchanged', async () => {
  const { seen, transport } = shop(() => { throw new Error('must not be reached'); });
  const out = await call(makeBridge(transport, {}));
  assert.equal(seen.length, 1); assert.equal(out.result.isError, true);
  assert.equal(out.result._meta['igneos/onboarding'].code, 'X402_PAYMENT_REQUIRED'); assert.equal(out.result._meta['igneos/payment'], undefined);
});

test('IGNEOS_TOOLS narrows tools/list to whole product families', async () => {
  const tools = ['base_token_liquidity', 'base_gas_priority', 'solana_mint_audit', 'domain_security_audit', 'database_x'].map(name => ({ name }));
  const transport = async body => reply({ jsonrpc: '2.0', id: JSON.parse(body).id, result: { tools } });
  const list = env => makeBridge(transport, env)(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).then(raw => JSON.parse(raw).result.tools.map(t => t.name));
  assert.deepEqual(await list({}), tools.map(t => t.name));
  assert.deepEqual(await list({ IGNEOS_TOOLS: 'base, Solana' }), ['base_token_liquidity', 'base_gas_priority', 'solana_mint_audit']);
  assert.deepEqual(await list({ IGNEOS_TOOLS: 'data' }), []);
  assert.deepEqual(await list({ IGNEOS_TOOLS: 'domain-security-audit' }), ['domain_security_audit']);
  assert.deepEqual(await list({ IGNEOS_TOOLS: 'bad value!' }), tools.map(t => t.name));
  assert.throws(() => toolFilter('bad value!'));
  assert.equal(toolFilter(''), null);
});

test('the two local wallet tools are listed once, answered locally and never forwarded', async () => {
  const { WALLET_TOOLS } = await import('../lib/bridge.mjs');
  const remote = [{ name: 'base_gas_priority' }, { name: 'crypto_hash_hmac' }];
  let page = 0, calls = 0, created = 0;
  const transport = async body => {
    const message = JSON.parse(body); calls++;
    if (message.method === 'tools/list') return reply({ jsonrpc: '2.0', id: message.id, result: page++ === 0 ? { tools: [remote[0]], nextCursor: 'p2' } : { tools: [remote[1]] } });
    throw new Error('a wallet tool must not reach the network');
  };
  const wallet = { status: async payer => ({ configured: !!payer, address: payer?.address ?? null }), create: async () => { created++; return { created: true, address: ADDRESS }; } };
  const payer = payerFor();
  const bridge = makeBridge(transport, {}, payer, () => {}, wallet);
  const list = async () => JSON.parse(await bridge(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }))).result.tools.map(t => t.name);
  assert.deepEqual(await list(), ['base_gas_priority']);
  assert.deepEqual(await list(), ['crypto_hash_hmac', 'igneos_wallet', 'igneos_wallet_create']);
  assert.equal(calls, 2);
  const tool = name => bridge(JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name, arguments: {} } })).then(JSON.parse);
  const status = await tool('igneos_wallet');
  assert.deepEqual(status.result.structuredContent, { configured: true, address: ADDRESS }); assert.equal(status.id, 5);
  assert.equal((await tool('igneos_wallet_create')).result.structuredContent.created, true);
  assert.equal(created, 1); assert.equal(calls, 2); assert.equal(payer.spent, 0n);
  assert.equal(JSON.stringify([status, WALLET_TOOLS]).includes(KEY), false);
  for (const t of WALLET_TOOLS) assert.match(t.description, /^Local, no charge\./);
  // Without the wallet option nothing is added and the names are ordinary remote tool names.
  const plain = makeBridge(async body => reply({ jsonrpc: '2.0', id: JSON.parse(body).id, result: { tools: remote } }), {});
  assert.equal(JSON.parse(await plain(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }))).result.tools.length, 2);
  const broken = makeBridge(transport, {}, null, () => {}, { status: async () => { throw new Error('disk'); }, create: async () => ({}) });
  assert.equal(JSON.parse(await broken(JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'igneos_wallet' } }))).result.isError, true);
});

test('a wallet that appears while the server runs is used on the next call without a restart', async () => {
  const { seen, transport } = shop(message => reply({ jsonrpc: '2.0', id: message.id, result: { content: [], structuredContent: { ok: true } } }));
  let payer = null;
  const bridge = makeBridge(transport, {}, () => payer, () => {});
  const first = await call(bridge, 1);
  assert.equal(first.result.isError, true); assert.equal(first.result._meta['igneos/onboarding'].code, 'X402_PAYMENT_REQUIRED');
  assert.match(first.result._meta['igneos/onboarding'].steps.join(' '), /igneos_wallet_create/);
  payer = payerFor();
  const second = await call(bridge, 2);
  assert.equal(second.result._meta['igneos/payment'].state, 'paid'); assert.equal(payer.spent, 2000n);
  assert.equal(seen.length, 3);
});

test('creating a wallet writes a private key file once and reports only public facts', async () => {
  const { createWallet, walletStatus } = await import('../lib/payer.mjs');
  const { mkdtempSync, statSync, readFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'igneos-wallet-'));
  try {
    const env = { IGNEOS_CONFIG_DIR: join(dir, 'cfg') };
    const made = createWallet(env);
    assert.equal(made.created, true); assert.match(made.address, /^0x[0-9a-fA-F]{40}$/);
    const stored = readFileSync(made.keyFile, 'utf8').trim();
    assert.equal(statSync(made.keyFile).mode & 0o777, 0o600);
    assert.equal(JSON.stringify(made).includes(stored.slice(2)), false);
    const again = createWallet(env);
    assert.equal(again.created, false); assert.equal(again.address, made.address);
    assert.equal(readFileSync(made.keyFile, 'utf8').trim(), stored);
    const loaded = loadPayer(env);
    assert.equal(loaded.address, made.address);
    const status = await walletStatus(loaded, env, async () => ({ status: 200, text: async () => JSON.stringify({ jsonrpc: '2.0', id: 1, result: '0x' + (5000).toString(16) }) }));
    assert.equal(status.usdcBalance, '0.005'); assert.equal(status.callsAtMinimumPrice, '2'); assert.equal(status.next, undefined);
    const empty = await walletStatus(loaded, env, async () => ({ status: 200, text: async () => '{"result":"0x0"}' }));
    assert.match(empty.next, /Send native USDC on Base/);
    const offline = await walletStatus(loaded, env, async () => { throw new Error('offline'); });
    assert.equal(offline.usdcBalance, null); assert.match(offline.balanceNote, /offline/);
    assert.equal(JSON.stringify([status, empty, offline]).includes(stored.slice(2)), false);
    assert.equal((await walletStatus(null, env)).configured, false);
    assert.equal(createWallet({ IGNEOS_PAYER_KEY: KEY }).created, false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
