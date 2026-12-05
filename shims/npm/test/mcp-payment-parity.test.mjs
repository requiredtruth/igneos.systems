import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBridge } from '../lib/bridge.mjs';

const payload = {
  x402Version: 2,
  accepted: { scheme: 'exact', network: 'eip155:8453', amount: '2000' },
  payload: { authorization: { value: '2000' }, signature: 'offline-fixture' }
};
const request = (id, method, params = {}) =>
  JSON.stringify({ jsonrpc: '2.0', id, method, params });
const call = (id, payment = payload) => request(id, 'tools/call', {
  name: 'fixture', arguments: {}, _meta: { 'x402/payment': payment, trace: 'fixture' }
});
const response = (id, fields) => ({
  status: 200, contentType: 'application/json',
  body: Buffer.from(JSON.stringify({ jsonrpc: '2.0', id, ...fields }))
});

test('signed encoded payment and full receipt metadata round-trip without modification', async () => {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const receipt = { success: true, network: 'eip155:8453', transaction: 'offline-fixture', extensions: { fixture: true } };
  const result = { structuredContent: { value: 42 }, _meta: { 'x402/payment-response': receipt, trace: 'unchanged' } };
  let calls = 0;
  const raw = call('paid-1', encoded);
  const bridge = makeBridge(async body => {
    calls++;
    assert.equal(body.toString(), raw);
    return response('paid-1', { result });
  }, { IGNEOS_MAX_PRICE_USDC: '0.002' });
  assert.deepEqual(JSON.parse(await bridge(raw)).result, result);
  assert.equal(calls, 1);
});

test('JSON-RPC replay rejection and its structured data pass through exactly once', async () => {
  let calls = 0;
  const error = { code: -32001, message: 'Payment already used', data: { reason: 'replay', retryable: false } };
  const bridge = makeBridge(async () => {
    calls++;
    return response(2, { error });
  }, {});
  assert.deepEqual(JSON.parse(await bridge(call(2))).error, error);
  assert.equal(calls, 1);
});

test('unsigned HTTP 402 prefers the V2 payment-required header over a conflicting body', async () => {
  const header = { x402Version: 2, accepts: [{ network: 'eip155:8453', amount: '2000' }] };
  const body = { x402Version: 2, accepts: [{ network: 'eip155:8453', amount: '9999' }] };
  const bridge = makeBridge(async () => ({
    status: 402, body: Buffer.from(JSON.stringify(body)),
    paymentRequired: Buffer.from(JSON.stringify(header)).toString('base64')
  }), {});
  const result = JSON.parse(await bridge(request(3, 'tools/call', { name: 'fixture' }))).result;
  assert.deepEqual(result.structuredContent, header);
  assert.equal(result.isError, true);
  assert.equal(result._meta['igneos/onboarding'].automaticSigning, false);
});

test('signed mismatched response ID is uncertain, never retried', async () => {
  let calls = 0;
  const bridge = makeBridge(async () => {
    calls++;
    return response('wrong-id', { result: { ok: true } });
  }, {});
  const result = JSON.parse(await bridge(call('correct-id')));
  assert.equal(result.id, 'correct-id');
  assert.match(result.error.message, /Payment outcome unknown/);
  assert.equal(calls, 1);
});

test('signed session expiry is uncertain and clears stale session for discovery', async () => {
  const sessions = [];
  const bridge = makeBridge(async (body, version, session) => {
    const m = JSON.parse(body);
    sessions.push({ method: m.method, version, session });
    if (m.method === 'initialize') return {
      ...response(m.id, { result: { protocolVersion: '2025-11-25' } }),
      sessionId: 'fixture-session'
    };
    if (m.method === 'tools/call') return { status: 404, body: Buffer.alloc(0) };
    return response(m.id, { result: { tools: [] } });
  }, {});
  await bridge(request(4, 'initialize'));
  assert.match(JSON.parse(await bridge(call(5))).error.message, /Payment outcome unknown/);
  assert.deepEqual(JSON.parse(await bridge(request(6, 'tools/list'))).result.tools, []);
  assert.deepEqual(sessions, [
    { method: 'initialize', version: undefined, session: undefined },
    { method: 'tools/call', version: '2025-11-25', session: 'fixture-session' },
    { method: 'tools/list', version: undefined, session: undefined }
  ]);
});
