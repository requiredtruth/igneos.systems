import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const cli = fileURLToPath(new URL('../bin/igneos-mcp.mjs', import.meta.url));

test('ambiguous commands fail before wallet access or network', () => {
  const dir = mkdtempSync(join(tmpdir(), 'igneos-cli-'));
  try {
    const env = { ...process.env, IGNEOS_CONFIG_DIR: dir, IGNEOS_PAYER_KEY: 'invalid-test-key' };
    for (const args of [
      ['--buy', 'crypto_hash_hmac', '{}', '--doctor'],
      ['--buy', 'crypto_hash_hmac', '{}', 'unexpected'],
      ['--buy', '--buy', 'crypto_hash_hmac', '{}'],
      ['--doctor', '--buy'],
      ['--help', '--version'],
      ['--wallet-new', '--refresh'],
      ['--list-tools', '--refresh', '--refresh'],
      ['--refresh', '--list-tools'],
    ]) {
      const out = spawnSync(process.execPath, [cli, ...args], { env, encoding: 'utf8', timeout: 5000 });
      assert.ifError(out.error);
      assert.equal(out.status, 2, args.join(' '));
      assert.match(out.stderr, /Usage:/);
      assert.equal(out.stdout, '');
    }
    const help = spawnSync(process.execPath, [cli, '--help'], { env, encoding: 'utf8', timeout: 5000 });
    assert.ifError(help.error);
    assert.equal(help.status, 0);
    assert.match(help.stdout, /Usage:/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
