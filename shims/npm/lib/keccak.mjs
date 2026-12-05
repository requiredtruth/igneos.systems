// Keccak-256 as used by Ethereum (original padding, not NIST SHA3-256).
// Small BigInt implementation: inputs here are a few hundred bytes at most.

const MASK = (1n << 64n) - 1n;
const rol = (value, bits) => bits === 0n ? value : ((value << bits) | (value >> (64n - bits))) & MASK;

function permute(lanes) {
  let lfsr = 1;
  for (let round = 0; round < 24; round++) {
    const columns = [0, 1, 2, 3, 4].map(x => lanes[x] ^ lanes[x + 5] ^ lanes[x + 10] ^ lanes[x + 15] ^ lanes[x + 20]);
    for (let x = 0; x < 5; x++) {
      const mix = columns[(x + 4) % 5] ^ rol(columns[(x + 1) % 5], 1n);
      for (let y = 0; y < 25; y += 5) lanes[x + y] ^= mix;
    }
    let x = 1, y = 0, current = lanes[1];
    for (let t = 0; t < 24; t++) {
      [x, y] = [y, (2 * x + 3 * y) % 5];
      const index = x + 5 * y;
      const next = lanes[index];
      lanes[index] = rol(current, BigInt(((t + 1) * (t + 2) / 2) % 64));
      current = next;
    }
    for (let row = 0; row < 25; row += 5) {
      const copy = lanes.slice(row, row + 5);
      for (let i = 0; i < 5; i++) lanes[row + i] = copy[i] ^ ((~copy[(i + 1) % 5] & MASK) & copy[(i + 2) % 5]);
    }
    for (let j = 0; j < 7; j++) {
      lfsr = ((lfsr << 1) ^ ((lfsr >> 7) * 0x71)) % 256;
      if (lfsr & 2) lanes[0] ^= 1n << BigInt((1 << j) - 1);
    }
  }
}

export function keccak256(input) {
  const data = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const rate = 136;
  const padded = Buffer.alloc(data.length + (rate - data.length % rate));
  data.copy(padded);
  padded[data.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;
  const lanes = new Array(25).fill(0n);
  for (let offset = 0; offset < padded.length; offset += rate) {
    for (let i = 0; i < rate / 8; i++) lanes[i] ^= padded.readBigUInt64LE(offset + 8 * i);
    permute(lanes);
  }
  const out = Buffer.alloc(32);
  for (let i = 0; i < 4; i++) out.writeBigUInt64LE(lanes[i], 8 * i);
  return out;
}
