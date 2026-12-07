import assert from 'node:assert/strict';
import {readFile, realpath, stat} from 'node:fs/promises';
import {isAbsolute, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';

test('Gemini manifest defaults to quote-only and references local files', async () => {
  const root = await realpath(fileURLToPath(new URL('../../../', import.meta.url)));
  const manifest = JSON.parse(await readFile(resolve(root, 'gemini-extension.json'), 'utf8'));
  const server = manifest.mcpServers.igneos;
  assert.equal(server.env.IGNEOS_AUTOPAY, 'off');
  assert.equal(manifest.contextFileName, 'GEMINI.md');
  assert.equal(server.command, 'node');
  assert.equal(server.cwd, '${extensionPath}');
  const entry = server.args[0];
  assert.ok(entry.startsWith('${extensionPath}${/}'));
  const suffix = entry.slice('${extensionPath}${/}'.length).replaceAll('${/}', sep);
  assert.ok(!suffix.includes('${') && !isAbsolute(suffix));
  for (const name of [suffix, manifest.contextFileName]) {
    const target = await realpath(resolve(root, name));
    const rel = relative(root, target);
    assert.ok(rel && rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel), 'file must remain inside repository');
    assert.ok((await stat(target)).isFile());
  }
});
