// Local secp256k1 signing for USDC TransferWithAuthorization (EIP-3009) payments.
// The key never leaves this process. Curve multiplication is done by Node's
// OpenSSL (ECDH public-key derivation); only the final modular arithmetic and
// Keccak run in JavaScript.

import { createECDH, createHmac, randomBytes } from 'node:crypto';
import { keccak256 } from './keccak.mjs';

const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const HALF_N = N >> 1n;

const word = value => Buffer.from(BigInt(value).toString(16).padStart(64, '0'), 'hex');
const addressWord = address => Buffer.from(address.slice(2).toLowerCase().padStart(64, '0'), 'hex');
const toBig = bytes => BigInt('0x' + Buffer.from(bytes).toString('hex'));

function inverse(value, modulus) {
  let [a, b, x, y] = [((value % modulus) + modulus) % modulus, modulus, 1n, 0n];
  while (b) {
    const q = a / b;
    [a, b] = [b, a - q * b];
    [x, y] = [y, x - q * y];
  }
  if (a !== 1n) throw new Error('not invertible');
  return ((x % modulus) + modulus) % modulus;
}

// k*G through OpenSSL: returns affine x and y as BigInt.
function basePoint(scalar) {
  const ecdh = createECDH('secp256k1');
  ecdh.setPrivateKey(word(scalar));
  const point = ecdh.getPublicKey();
  return { x: toBig(point.subarray(1, 33)), y: toBig(point.subarray(33, 65)), raw: point };
}

export function parseKey(raw) {
  if (typeof raw !== 'string') throw new Error('payer key must be text');
  const hex = raw.trim().replace(/^0x/i, '');
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error('payer key must be 32 bytes of hex');
  const key = BigInt('0x' + hex);
  if (key < 1n || key >= N) throw new Error('payer key is out of range');
  return key;
}

export function newKey() {
  for (;;) {
    const candidate = toBig(randomBytes(32));
    if (candidate >= 1n && candidate < N) return candidate;
  }
}

export const keyHex = key => '0x' + key.toString(16).padStart(64, '0');

export function checksumAddress(address) {
  const plain = address.toLowerCase().replace(/^0x/, '');
  const hash = keccak256(Buffer.from(plain, 'ascii')).toString('hex');
  return '0x' + [...plain].map((c, i) => parseInt(hash[i], 16) >= 8 ? c.toUpperCase() : c).join('');
}

export function addressOf(key) {
  const { raw } = basePoint(key);
  return checksumAddress('0x' + keccak256(raw.subarray(1)).subarray(12).toString('hex'));
}

// RFC 6979 deterministic nonce (HMAC-SHA256), so a weak random source can never leak the key.
function deterministicNonce(key, digest) {
  const keyBytes = word(key);
  const message = word(toBig(digest) % N);
  const hmac = (k, ...parts) => createHmac('sha256', k).update(Buffer.concat(parts)).digest();
  let v = Buffer.alloc(32, 1), k = Buffer.alloc(32, 0);
  k = hmac(k, v, Buffer.from([0]), keyBytes, message);
  v = hmac(k, v);
  k = hmac(k, v, Buffer.from([1]), keyBytes, message);
  v = hmac(k, v);
  for (;;) {
    v = hmac(k, v);
    const candidate = toBig(v);
    if (candidate >= 1n && candidate < N) return candidate;
    k = hmac(k, v, Buffer.from([0]));
    v = hmac(k, v);
  }
}

// Low-s signature over a 32-byte digest: {r, s, recovery}.
export function signDigest(key, digest) {
  if (digest.length !== 32) throw new Error('digest must be 32 bytes');
  const z = toBig(digest);
  const nonce = deterministicNonce(key, digest);
  const point = basePoint(nonce);
  const r = point.x % N;
  if (r === 0n) throw new Error('signature failed');
  let s = inverse(nonce, N) * ((z + r * key) % N) % N;
  if (s === 0n) throw new Error('signature failed');
  let recovery = Number(point.y & 1n) | (point.x >= N ? 2 : 0);
  if (s > HALF_N) { s = N - s; recovery ^= 1; }
  return { r, s, recovery };
}

const DOMAIN_TYPE = keccak256('EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)');
const TRANSFER_TYPE = keccak256('TransferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)');

export function transferDigest({ name, version, chainId, verifyingContract }, auth) {
  const separator = keccak256(Buffer.concat([DOMAIN_TYPE, keccak256(name), keccak256(version),
    word(chainId), addressWord(verifyingContract)]));
  const struct = keccak256(Buffer.concat([TRANSFER_TYPE, addressWord(auth.from), addressWord(auth.to),
    word(auth.value), word(auth.validAfter), word(auth.validBefore), Buffer.from(auth.nonce.slice(2), 'hex')]));
  return keccak256(Buffer.concat([Buffer.from([0x19, 0x01]), separator, struct]));
}

// Returns the 65-byte r||s||v signature as 0x-hex.
export function signTransfer(key, domain, auth) {
  const { r, s, recovery } = signDigest(key, transferDigest(domain, auth));
  return '0x' + r.toString(16).padStart(64, '0') + s.toString(16).padStart(64, '0') + (27 + recovery).toString(16);
}

export const freshNonce = () => '0x' + randomBytes(32).toString('hex');
