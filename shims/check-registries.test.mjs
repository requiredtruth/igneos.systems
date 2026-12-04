import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';

test('registry evidence distinguishes valid metadata, absence, and unknowns', async t => {
  const targets = JSON.parse(await readFile(new URL('./registry-targets.json', import.meta.url)));
  const fixtures = {
    npm: [200, JSON.stringify({'dist-tags': {latest: '1.2.3'}}), 'name_exists'],
    pypi: [404, '', 'name_unclaimed'],
    jsr: [200, '<html>maintenance</html>', 'unknown'],
    'crates.io': [410, '', 'unknown'],
    go: [200, JSON.stringify({Version: 'v0.1.0'}), 'name_exists'],
    nuget: [200, '{"versions":[]}', 'unknown'],
  };
  let cursor = 0;
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    assert.equal(options.redirect, 'error');
    const [status, body] = fixtures[targets.packages[cursor++].registry] ?? [429, ''];
    return new Response(body, {status});
  });
  let report;
  t.mock.method(console, 'log', value => { report = JSON.parse(value); });
  await import('./check-registries.mjs');
  assert.equal(cursor, targets.packages.length);
  for (const [index, row] of report.entries()) {
    assert.equal(row.registry, targets.packages[index].registry);
    assert.equal(row.state, fixtures[row.registry]?.[2] ?? 'unknown');
  }
  assert.equal(report.find(row => row.registry === 'npm').latestVersion, '1.2.3');
  assert.equal(report.find(row => row.registry === 'go').latestVersion, 'v0.1.0');
});
