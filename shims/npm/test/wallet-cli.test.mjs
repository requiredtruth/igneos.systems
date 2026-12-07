import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/igneos-mcp.mjs', import.meta.url));
const stub = `
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import { syncBuiltinESMExports } from 'node:module';
let calls = 0;
const deny = () => { calls++; throw new Error('unexpected outbound transport'); };
globalThis.fetch = deny;
http.request = http.get = https.request = https.get = deny;
net.connect = net.createConnection = net.Socket.prototype.connect = tls.connect = deny;
syncBuiltinESMExports();
process.on('exit', () => process.stderr.write('outbound calls: ' + calls + '\\n'));
`;

test('check-wallet with autopay off reports unverified balance without outbound calls', () => {
  const home = mkdtempSync(join(tmpdir(), 'igneos-wallet-cli-'));
  try {
    const config = join(home, 'config');
    mkdirSync(config);
    const env = {
      HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home,
      IGNEOS_CONFIG_DIR: config, IGNEOS_AUTOPAY: 'off',
      IGNEOS_PAYER_KEY: 'deliberately-invalid-synthetic-key',
    };
    // Only OS startup variables are inherited, never payer or proxy settings.
    for (const name of ['SystemRoot', 'WINDIR']) {
      if (process.env[name] !== undefined) env[name] = process.env[name];
    }
    const run = spawnSync(process.execPath,
      ['--import', 'data:text/javascript,' + encodeURIComponent(stub), cli, '--check-wallet'],
      { env, encoding: 'utf8', timeout: 10000 });
    assert.ifError(run.error);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stderr, 'outbound calls: 0\n');
    const report = JSON.parse(run.stdout);
    for (const [key, expected] of Object.entries({
      payerConfigured: false, signsLocally: false, balanceVerified: false,
      usdcBalance: null, callsAtMinimumPrice: null, problem: null,
    })) assert.equal(report[key], expected, key);
    assert.deepEqual(readdirSync(config), []);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
