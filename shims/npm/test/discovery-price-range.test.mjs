import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceRange } from '../lib/discovery.mjs';

const tool = usd => ({_meta: {'x402/price': {usd}}});

test('missing and malformed metadata never implies a free tool', () => {
  const invalid = [null, undefined, '', ' ', false, true, [], {}, 0, -1, '-0.002',
    'NaN', Infinity, '0x2', '2e-3', '0.0000001'];
  assert.equal(priceRange([{}, ...invalid.map(tool)]), null);
  assert.deepEqual(priceRange([tool('0.002'), ...invalid.map(tool)]),
    {minUSDC: '0.002', maxUSDC: '0.002', priced: 1});
});

test('six-decimal USDC prices retain exact precision and ordinary formatting', () => {
  assert.deepEqual(priceRange([tool(0.002), tool('0.002001'), tool('0.002999')]),
    {minUSDC: '0.002', maxUSDC: '0.002999', priced: 3});
  assert.deepEqual(priceRange([tool('0.100000'), tool('0.002500')]),
    {minUSDC: '0.0025', maxUSDC: '0.100', priced: 2});
});
