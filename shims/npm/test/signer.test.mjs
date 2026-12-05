import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keccak256 } from '../lib/keccak.mjs';
import { parseKey, newKey, keyHex, addressOf, checksumAddress, signTransfer, transferDigest } from '../lib/signer.mjs';

// Public test keys 1, 2 and 3. Expected signatures come from an independent implementation
// whose payments settle on Base and Polygon mainnet.
const PAY_TO = '0x505C88E6Dfa6e54b8851939dBEb5303c2080f816';
const VECTORS = [
  { key: '1', address: '0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf', chainId: 8453, asset: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    value: '2000', validAfter: '1796438000', validBefore: '1796438060', nonce: '0x' + '11'.repeat(32),
    signature: '0x7f1f2c0a8af4dc846f0046f69fc6193ad907773f20a8fc85293196b28a6a17152c456ca6c71199c87155a429ed4112a5b9f501127665a1c6532bf542378a3d9a1b' },
  { key: '2', address: '0x2B5AD5c4795c026514f8317c7a215E218DcCD6cF', chainId: 137, asset: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359',
    value: '80000', validAfter: '0', validBefore: '1796438060', nonce: '0x' + 'ab'.repeat(32),
    signature: '0xdc6141f0406b6d3e6734583647d7620e36a053768710be98059df1f33454546c5a6f3bf2538c138a6feeef53a8e074f58b64d33a077d542bca9d85f91771e9551c' },
  { key: '3', address: '0x6813Eb9362372EEF6200f3b1dbC3f819671cBA69', chainId: 8453, asset: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    value: '5000', validAfter: '1796437995', validBefore: '1796438055', nonce: '0x' + '00'.repeat(31) + '01',
    signature: '0x339c43199345662e512fe0a3a8af120cff7a66ddadc776e215605a9a858529452cd995208ceb740a9180e6399752c78c12ef181e6985851af12bb0d46321745c1b' },
];
const domainOf = v => ({ name: 'USD Coin', version: '2', chainId: v.chainId, verifyingContract: v.asset });
const authOf = v => ({ from: v.address, to: PAY_TO, value: v.value, validAfter: v.validAfter, validBefore: v.validBefore, nonce: v.nonce });

test('Keccak-256 matches the Ethereum reference values', () => {
  assert.equal(keccak256('').toString('hex'), 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  assert.equal(keccak256('abc').toString('hex'), '4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
  // Crosses the 136-byte block boundary.
  assert.equal(keccak256(Buffer.alloc(136, 0x61)).length, 32);
  assert.notEqual(keccak256(Buffer.alloc(135, 0x61)).toString('hex'), keccak256(Buffer.alloc(136, 0x61)).toString('hex'));
});

test('addresses and EIP-3009 signatures match the reference implementation', () => {
  for (const v of VECTORS) {
    const key = parseKey(v.key.padStart(64, '0'));
    assert.equal(addressOf(key), v.address);
    assert.equal(signTransfer(key, domainOf(v), authOf(v)), v.signature);
  }
});

test('every signed field changes the digest', () => {
  const v = VECTORS[0];
  const base = transferDigest(domainOf(v), authOf(v)).toString('hex');
  const changed = [
    transferDigest({ ...domainOf(v), chainId: 137 }, authOf(v)),
    transferDigest({ ...domainOf(v), verifyingContract: VECTORS[1].asset }, authOf(v)),
    transferDigest({ ...domainOf(v), version: '1' }, authOf(v)),
    transferDigest(domainOf(v), { ...authOf(v), to: v.address }),
    transferDigest(domainOf(v), { ...authOf(v), value: '2001' }),
    transferDigest(domainOf(v), { ...authOf(v), validBefore: '1796438061' }),
    transferDigest(domainOf(v), { ...authOf(v), nonce: '0x' + '12'.repeat(32) }),
  ].map(d => d.toString('hex'));
  assert.equal(new Set([base, ...changed]).size, changed.length + 1);
});

test('key parsing accepts 0x and bare hex, rejects everything else', () => {
  assert.equal(parseKey('0x' + '0'.repeat(63) + '1'), 1n);
  assert.equal(parseKey(' ' + 'e'.repeat(64) + '\n') > 0n, true);
  for (const bad of ['', '0x', '12', 'z'.repeat(64), '0'.repeat(64), 'f'.repeat(64), '0x' + '1'.repeat(65)]) assert.throws(() => parseKey(bad));
  assert.throws(() => parseKey(undefined));
});

test('new keys are valid, distinct and round-trip through their hex form', () => {
  const a = newKey(), b = newKey();
  assert.notEqual(a, b);
  assert.equal(parseKey(keyHex(a)), a);
  assert.match(addressOf(a), /^0x[0-9a-fA-F]{40}$/);
  assert.equal(checksumAddress(addressOf(a).toLowerCase()), addressOf(a));
});
