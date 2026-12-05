import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, sep } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const manifest = JSON.parse(readFileSync(join(root, 'gemini-extension.json'), 'utf8'));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const server = manifest.mcpServers.igneos;

test('Gemini extension runs the bundled connector with automatic payment disabled', () => {
  assert.match(manifest.name, /^[a-z0-9-]+$/);
  assert.equal(manifest.version, pkg.version);
  assert.equal(server.command, 'node');
  assert.equal(server.cwd, '${extensionPath}');
  assert.deepEqual(server.env, { IGNEOS_AUTOPAY: 'off' });
  assert.equal(server.trust, undefined);
  assert.deepEqual(server.args, ['${extensionPath}${/}' + pkg.bin['igneos-mcp'].replaceAll('/', '${/}')]);
  const script = server.args[0].replaceAll('${extensionPath}', root.replace(/[\\/]$/, '')).replaceAll('${/}', sep);
  assert.ok(statSync(script).isFile());
  assert.ok(statSync(join(root, manifest.contextFileName)).isFile());
  const run = spawnSync(process.execPath, [script, '--version'], {
    cwd: root, env: { ...process.env, IGNEOS_AUTOPAY: 'off' }, encoding: 'utf8', timeout: 10000
  });
  assert.equal(run.status, 0, run.stderr || String(run.error || ''));
  assert.match(run.stdout.trim(), /^\d+\.\d+\.\d+/);
});
