import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { makeBridge } from "../src/bridge.ts";
import { cacheDirectory, cachePath, readCache, writeCache } from "../src/cache.ts";
import { ENDPOINT } from "../src/constants.ts";
import { discover, type Discovery, priceRange, summarizeTools, toolPriceAtomic } from "../src/discovery.ts";
import { envOf, fakeTransport, initialized, result, tool } from "./helpers.ts";

test("discover initializes, confirms and follows every page without calling a tool", async () => {
  const { transport, requests, bodies } = fakeTransport([
    initialized("sess-1"),
    { status: 202 },
    result(2, { tools: [tool("a", "0.002", "2000")], nextCursor: "page-2" }),
    result(3, { tools: [tool("b", "0.1", "100000"), "not a tool"] }),
    {},
  ]);
  let clock = 1000;
  const catalog = await discover(makeBridge({ transport }), () => (clock += 50));
  assert.equal(catalog.endpoint, ENDPOINT);
  assert.equal(catalog.protocolVersion, "2025-11-25");
  assert.deepEqual(catalog.server, { name: "igneos-x402", version: "1" });
  assert.deepEqual(catalog.tools.map((t) => t.name), ["a", "b"]);
  assert.equal(catalog.pages, 2);
  assert.equal(catalog.truncated, false);
  assert.equal(catalog.latencyMs, 50);
  const sent = bodies().slice(0, 4).map((body) => JSON.parse(body));
  assert.deepEqual(sent.map((m) => m.method), ["initialize", "notifications/initialized", "tools/list", "tools/list"]);
  assert.equal(sent[0].params.clientInfo.name, "igneos-mcp-jsr");
  assert.deepEqual(sent[2].params, {});
  assert.deepEqual(sent[3].params, { cursor: "page-2" });
  assert.equal(requests[4].method, "DELETE", "the session is ended afterwards");
  assert.equal(bodies().some((body) => body.includes("tools/call")), false);
});

test("discover stops at the page limit and says so", async () => {
  const script = [initialized(), { status: 202 }];
  for (let page = 0; page < 20; page++) script.push(result(page + 2, { tools: [tool(`t${page}`, "0.002", "2000")], nextCursor: `c${page}` }));
  const catalog = await discover(makeBridge({ transport: fakeTransport(script).transport }));
  assert.equal(catalog.pages, 20);
  assert.equal(catalog.tools.length, 20);
  assert.equal(catalog.truncated, true);
});

test("discover reports server errors and malformed lists", async () => {
  const noSleep = (): Promise<void> => Promise.resolve();
  const down = makeBridge({ transport: fakeTransport([{ status: 503 }, { status: 503 }, { status: 503 }]).transport, sleep: noSleep });
  await assert.rejects(discover(down), /initialize failed: The Igneos MCP endpoint is unavailable/);
  const odd = makeBridge({ transport: fakeTransport([initialized(), { status: 202 }, result(2, { tools: "none" })]).transport });
  await assert.rejects(discover(odd), /tools\/list returned no tools array/);
});

test("prices are read from tool metadata as exact amounts", () => {
  const tools = [tool("a", "0.002", "2000"), tool("b", "0.1", "100000"), { name: "free" }, { name: "usd", _meta: { "x402/price": { usd: "0.02" } } }];
  assert.equal(toolPriceAtomic(tools[0]), 2000n);
  assert.equal(toolPriceAtomic(tools[2]), null);
  assert.equal(toolPriceAtomic(tools[3]), 20000n);
  assert.deepEqual(priceRange(tools), { minUSDC: "0.002", maxUSDC: "0.1", priced: 3 });
  assert.equal(priceRange([{ name: "free" }]), null);
  const summary = summarizeTools(tools);
  assert.deepEqual(summary[0], {
    name: "a",
    title: "a title",
    description: "a description",
    priceUSDC: "0.002",
    network: "eip155:8453",
    resource: "https://igneos.systems/api/v1/a.php",
    inputSchema: { type: "object", properties: {} },
  });
  assert.deepEqual(summary[2], { name: "free", title: null, description: "", priceUSDC: null, network: null, resource: null, inputSchema: null });
});

const sample = (fetchedAt: number): Discovery => ({
  endpoint: ENDPOINT,
  protocolVersion: "2025-11-25",
  server: { name: "igneos-x402" },
  tools: [tool("a", "0.002", "2000")],
  pages: 1,
  truncated: false,
  latencyMs: 5,
  fetchedAt,
});

test("the cache location follows the platform conventions", () => {
  assert.equal(cachePath(envOf({ XDG_CACHE_HOME: "/x/cache", HOME: "/home/u" }), "linux"), join("/x/cache", "igneos-mcp", "tools-jsr-v1.json"));
  assert.equal(cacheDirectory(envOf({ XDG_CACHE_HOME: "relative", HOME: "/home/u" }), "linux"), join("/home/u", ".cache", "igneos-mcp"));
  assert.equal(cacheDirectory(envOf({ HOME: "/Users/u" }), "darwin"), join("/Users/u", ".cache", "igneos-mcp"));
  assert.equal(cacheDirectory(envOf({ LOCALAPPDATA: "C:\\Users\\u\\AppData\\Local" }), "win32"), join("C:\\Users\\u\\AppData\\Local", "igneos-mcp", "Cache"));
  assert.equal(cacheDirectory(envOf(), "win32"), null);
  assert.equal(cachePath(envOf(), "win32"), null);
});

test("the cache round-trips, expires and ignores damaged or foreign files", async () => {
  const directory = await mkdtemp(join(tmpdir(), "igneos-mcp-test-"));
  try {
    const path = join(directory, "nested", "tools-jsr-v1.json");
    assert.equal(await readCache(path, 1000), null, "absent");
    assert.equal(await writeCache(path, sample(1000)), true);
    assert.deepEqual(await readCache(path, 1000 + 299_999), sample(1000));
    assert.equal(await readCache(path, 1000 + 300_000), null, "stale");
    assert.equal(await readCache(path, 999), null, "from the future");
    if (process.platform !== "win32") {
      assert.equal((await stat(path)).mode & 0o777, 0o600);
      assert.equal((await stat(join(directory, "nested"))).mode & 0o777, 0o700);
    }
    assert.equal(await writeCache(path, sample(2000)), true, "an existing file is replaced");
    assert.equal((await readCache(path, 2000))?.fetchedAt, 2000);
    assert.deepEqual(JSON.parse(await readFile(path, "utf8")), sample(2000));
    await writeFile(path, JSON.stringify({ ...sample(1000), endpoint: "https://example.com/mcp" }));
    assert.equal(await readCache(path, 1000), null, "another endpoint's data is ignored");
    await writeFile(path, "{ not json");
    assert.equal(await readCache(path, 1000), null, "damaged");
    await writeFile(path, JSON.stringify({ ...sample(1000), tools: ["x"] }));
    assert.equal(await readCache(path, 1000), null, "wrong shape");
    assert.equal(await readCache(null), null);
    assert.equal(await writeCache(null, sample(1)), false);
    assert.equal(await writeCache(join(path, "under-a-file", "x.json"), sample(1)), false, "an unwritable location is reported, not thrown");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
