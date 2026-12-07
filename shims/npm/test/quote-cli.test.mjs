import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/igneos-mcp.mjs', import.meta.url));
const quote = { x402Version: 2, resource: { url: 'https://igneos.systems/api/v1/crypto/hash-hmac.php' },
  accepts: [{ scheme: 'exact', network: 'eip155:8453', amount: '2000' }] };

// Intercept every outbound HTTPS call inside the child; fail on any signed
// request or unexpected method, and return a deterministic MCP quote.
const stub = `
import https from 'node:https';
import { EventEmitter } from 'node:events';
https.request = (url, options, callback) => {
  if (url.href !== 'https://igneos.systems/mcp.php' || options.method !== 'POST') throw new Error('unexpected target');
  const req = new EventEmitter();
  req.destroy = error => req.emit('error', error);
  req.end = body => {
    const msg = JSON.parse(body);
    if (msg.params?._meta?.['x402/payment'] != null) throw new Error('must not sign');
    if (msg.method === 'initialize' && process.env.QUOTE_TEST_TRANSPORT_DOWN === '1') {
      queueMicrotask(() => {
        req.emit('error', new Error('simulated transport outage'));
        req.emit('close');
      });
      return;
    }
    let value, status = 200;
    if (msg.method === 'initialize') value = { jsonrpc: '2.0', id: msg.id, result: { protocolVersion: '2025-11-25' } };
    else if (msg.method === 'notifications/initialized') status = 202;
    else if (msg.method === 'tools/call') {
      if (msg.params.name !== 'crypto_hash_hmac' || msg.params.arguments.input !== 'hello') throw new Error('wrong tool');
      if (process.env.QUOTE_TEST_RPC_ERROR === '1') value = { jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: 'checkout unavailable' } };
      else value = { jsonrpc: '2.0', id: process.env.QUOTE_TEST_WRONG_RESPONSE_ID === '1' ? 'unrelated-response-id' : msg.id, result: { isError: process.env.QUOTE_TEST_SUCCESS_ENVELOPE !== '1', structuredContent:
        process.env.QUOTE_TEST_INVALID === '1' ? {} :
        process.env.QUOTE_TEST_NONARRAY_ACCEPTS === '1' ? ${JSON.stringify({...quote, accepts: {length: 1}})} :
        process.env.QUOTE_TEST_V1 === '1' ? ${JSON.stringify({...quote, x402Version: 1})} :
        process.env.QUOTE_TEST_EMPTY_ACCEPTS === '1' ? ${JSON.stringify({...quote, accepts: []})} : ${JSON.stringify(quote)} } };
    } else throw new Error('unexpected method');
    queueMicrotask(() => {
      const res = new EventEmitter();
      res.statusCode = status;
      res.headers = { 'content-type': 'application/json' };
      callback(res);
      if (value) res.emit('data', Buffer.from(JSON.stringify(value)));
      res.emit('end');
      req.emit('close');
    });
  };
  return req;
};
`;

function invoke(args, env = {}) {
  return spawnSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(stub), cli, ...args],
    { encoding: 'utf8', timeout: 10000, env: { ...process.env,
      IGNEOS_AUTOPAY: 'on', IGNEOS_PAYER_KEY: 'deliberately-invalid-key', ...env } });
}

test('quote mode ignores configured payer and returns unsigned live terms', () => {
  const run = invoke(['--quote', 'crypto_hash_hmac', '{"input":"hello"}']);
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), { ok: true, paid: false, quote, error: null });
});

test('non-quote tool errors fail closed', () => {
  const run = invoke(['--quote', 'crypto_hash_hmac', '{"input":"hello"}'], { QUOTE_TEST_INVALID: '1' });
  assert.equal(run.status, 1, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), { ok: false, paid: false, quote: null, error: 'No valid x402 V2 quote returned' });
});

test('quote mode rejects empty payment options', () => {
  const run = invoke(['--quote', 'crypto_hash_hmac', '{"input":"hello"}'], { QUOTE_TEST_EMPTY_ACCEPTS: '1' });
  assert.equal(run.status, 1, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), { ok: false, paid: false, quote: null, error: 'No valid x402 V2 quote returned' });
});

test('quote mode rejects successful tool envelopes with payment terms', () => {
  const run = invoke(['--quote', 'crypto_hash_hmac', '{"input":"hello"}'], { QUOTE_TEST_SUCCESS_ENVELOPE: '1' });
  assert.equal(run.status, 1, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), { ok: false, paid: false, quote: null, error: 'No valid x402 V2 quote returned' });
});

test('quote mode preserves JSON-RPC errors without payment', () => {
  const run = invoke(['--quote', 'crypto_hash_hmac', '{"input":"hello"}'], { QUOTE_TEST_RPC_ERROR: '1' });
  assert.equal(run.status, 1, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), { ok: false, paid: false, quote: null, error: 'checkout unavailable' });
});

test('quote mode rejects V1 payment terms', () => {
  const run = invoke(['--quote', 'crypto_hash_hmac', '{"input":"hello"}'], { QUOTE_TEST_V1: '1' });
  assert.equal(run.status, 1, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), { ok: false, paid: false, quote: null, error: 'No valid x402 V2 quote returned' });
});

test('quote mode rejects mixed actions and non-object arguments', () => {
  for (const args of [['--quote','crypto_hash_hmac','{}','--buy'], ['--quote','crypto_hash_hmac','[]'], ['--quote','crypto_hash_hmac','{']]) {
    const run = invoke(args);
    assert.equal(run.status, 2, run.stderr);
    assert.equal(run.stdout, '');
  }
});

test('quote mode rejects non-array payment options', () => {
  const run = invoke(['--quote', 'crypto_hash_hmac', '{"input":"hello"}'], { QUOTE_TEST_NONARRAY_ACCEPTS: '1' });
  assert.equal(run.status, 1, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), { ok: false, paid: false, quote: null, error: 'No valid x402 V2 quote returned' });
});

test('quote mode fails closed when initialization transport is unavailable', () => {
  const run = invoke(['--quote', 'crypto_hash_hmac', '{"input":"hello"}'], { QUOTE_TEST_TRANSPORT_DOWN: '1' });
  assert.equal(run.status, 1, run.stderr);
  assert.equal(run.stdout, '');
  assert.equal(run.stderr, 'Igneos diagnostics failed: Remote MCP transport unavailable or response invalid.\n');
});

test('quote mode rejects unrelated JSON-RPC response IDs', () => {
  const run = invoke(['--quote', 'crypto_hash_hmac', '{"input":"hello"}'], { QUOTE_TEST_WRONG_RESPONSE_ID: '1' });
  assert.equal(run.status, 1, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), { ok: false, paid: false, quote: null, error: 'Remote MCP transport unavailable or response invalid.' });
});
