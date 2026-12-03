#!/usr/bin/env node
// Read-only public registry readback for shims/registry-targets.json.
// One GET per target, fixed public registry hosts only, 15 s timeout each.
// Usage: node shims/check-registries.mjs [--write]
import { readFile, writeFile } from 'node:fs/promises';

const FILE = new URL('./registry-targets.json', import.meta.url);
const enc = encodeURIComponent;
const goProxyPath = name => name.replace(/[A-Z]/g, letter => `!${letter.toLowerCase()}`);
const LOOKUPS = {
  npm: n => [`https://registry.npmjs.org/${n.replace('/', '%2f')}`, d => d['dist-tags']?.latest],
  pypi: n => [`https://pypi.org/pypi/${enc(n)}/json`, d => d.info?.version],
  jsr: n => [`https://jsr.io/${n}/meta.json`, d => d.latest],
  'crates.io': n => [`https://crates.io/api/v1/crates/${enc(n)}`, d => d.crate?.max_stable_version],
  go: n => [`https://proxy.golang.org/${goProxyPath(n)}/@latest`, d => d.Version],
  homebrew: n => [`https://formulae.brew.sh/api/formula/${enc(n)}.json`, d => d.versions?.stable],
  packagist: n => [`https://repo.packagist.org/p2/${n}.json`, d => Object.values(d.packages ?? {})[0]?.[0]?.version],
  rubygems: n => [`https://rubygems.org/api/v1/gems/${enc(n)}.json`, d => d.version],
  nuget: n => [`https://api.nuget.org/v3-flatcontainer/${n.toLowerCase()}/index.json`, d => d.versions?.at(-1)],
};

async function check(target) {
  const lookup = LOOKUPS[target.registry];
  if (!lookup) return {state: 'unsupported'};
  const [url, version] = lookup(target.name);
  try {
    const res = await fetch(url, {redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: {'User-Agent': 'igneos-shim-registry-check (+https://igneos.systems)', Accept: 'application/json'}});
    if (res.status === 404) return {state: 'name_unclaimed', http: res.status, url};
    if (!res.ok) return {state: 'unknown', http: res.status, url};
    const body = await res.json().catch(() => null);
    const latestVersion = body && typeof body === 'object' ? version(body) : null;
    if (typeof latestVersion !== 'string' || !latestVersion.trim())
      return {state: 'unknown', http: res.status, url, reason: 'missing_registry_version'};
    return {state: 'name_exists', http: res.status, url, latestVersion};
  } catch (e) {
    return {state: 'unreachable', error: e.name, url};
  }
}

const doc = JSON.parse(await readFile(FILE, 'utf8'));
const checkedAt = new Date().toISOString();
for (const target of doc.packages) {
  const result = await check(target);
  target.registryCheck = {checkedAt, ...result};
  // A name that exists is not evidence of ownership; publishedVersion is set only
  // after a verified release from this repository.
}
if (process.argv.includes('--write')) await writeFile(FILE, JSON.stringify(doc, null, 2) + '\n');
console.log(JSON.stringify(doc.packages.map(p => ({registry: p.registry, name: p.name, status: p.status, ...p.registryCheck})), null, 2));
