import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { clientConfig, type ClientName, CLIENTS, type CliIo, launchCommand, main, usage } from "../src/cli.ts";
import { VERSION } from "../src/constants.ts";
import type { Transport } from "../src/transport.ts";
import { fakeTransport, initialized, result, type Step, tool } from "./helpers.ts";

interface Harness {
  io: CliIo;
  out: string[];
  err: string[];
}

function harness(env: Record<string, string>, transport?: Transport, extra: Partial<CliIo> = {}): Harness {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    env: (name) => env[name],
    out: (text) => void out.push(text),
    err: (text) => void err.push(text),
    bridge: { transport, sleep: () => Promise.resolve() },
    ...extra,
  };
  return { io, out, err };
}

const catalog = (): Step[] => [initialized(), { status: 202 }, result(2, { tools: [tool("alpha", "0.002", "2000"), tool("beta", "0.1", "100000")] })];

async function withCache<T>(run: (env: Record<string, string>) => Promise<T>): Promise<T> {
  const directory = await mkdtemp(join(tmpdir(), "igneos-mcp-cli-"));
  try {
    return await run({ XDG_CACHE_HOME: directory, LOCALAPPDATA: directory });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test("the package version matches deno.json", () => {
  const manifest = JSON.parse(readFileSync(new URL("../deno.json", import.meta.url), "utf8"));
  assert.equal(manifest.version, VERSION);
  assert.equal(manifest.name, "@igneos/mcp");
});

test("--help and --version print to stdout and succeed", async () => {
  for (const flag of ["--help", "-h"]) {
    const h = harness({});
    assert.equal(await main([flag], h.io), 0);
    assert.equal(h.out.join(""), usage());
    assert.deepEqual(h.err, []);
  }
  for (const flag of ["--version", "-V"]) {
    const h = harness({});
    assert.equal(await main([flag], h.io), 0);
    assert.equal(h.out.join(""), VERSION + "\n");
  }
});

test("unknown or conflicting flags are a usage error on stderr", async () => {
  for (
    const argv of [["--nope"], ["--doctor", "--list-tools"], ["--refresh"], ["--doctor", "extra"], ["--print-config"], ["--print-config", "emacs"], [
      "--print-config=",
    ]]
  ) {
    const h = harness({}, fakeTransport([]).transport);
    assert.equal(await main(argv, h.io), 2, argv.join(" "));
    assert.deepEqual(h.out, [], "stdout stays empty");
    assert.ok(h.err.join("").length > 0);
  }
});

test("no arguments runs the stdio server", async () => {
  let served = 0;
  const h = harness({}, undefined, { serve: () => (served++, Promise.resolve()) });
  assert.equal(await main([], h.io), 0);
  assert.equal(served, 1);
});

test("--print-config produces a valid block for every client", async () => {
  for (const client of CLIENTS) {
    const h = harness({}, undefined, { entry: "file:///opt/igneos/shims/jsr/cli.ts" });
    assert.equal(await main(["--print-config", client], h.io), 0);
    const text = h.out.join("");
    assert.match(h.err.join(""), /^Add this to /);
    if (client === "continue") {
      const launch = launchCommand("file:///opt/igneos/shims/jsr/cli.ts");
      const expected = ["mcpServers:", "  - name: igneos", `    command: ${launch.command}`, "    args:"]
        .concat(launch.args.map((arg) => `      - ${JSON.stringify(arg)}`))
        .concat(["    env:", '      IGNEOS_MAX_PRICE_USDC: "0.05"', ""]);
      assert.equal(text, expected.join("\n"));
      assert.equal(launch.args.at(-1), "/opt/igneos/shims/jsr/cli.ts");
      continue;
    }
    const block = JSON.parse(text);
    const server = block[client === "zed" ? "context_servers" : "mcpServers"].igneos;
    assert.equal(typeof server.command, "string");
    assert.equal(server.args.at(-1), "/opt/igneos/shims/jsr/cli.ts");
    assert.deepEqual(server.env, { IGNEOS_MAX_PRICE_USDC: "0.05" });
    assert.equal(JSON.stringify(block).includes('IGNEOS_PAYER_KEY":'), false, "the key is never placed in a client file");
  }
  const h = harness({});
  assert.equal(await main(["--print-config=cursor"], h.io), 0);
  assert.equal(JSON.parse(h.out.join("")).mcpServers.igneos.args.at(-1), `jsr:@igneos/mcp@${VERSION}/cli`);
});

test("the launch command grants Deno only the fixed host and three variables", () => {
  const { command, args } = launchCommand(undefined);
  const config = clientConfig("claude-desktop" as ClientName, undefined);
  assert.equal(JSON.parse(config).mcpServers.igneos.command, command);
  if (command === "deno") {
    assert.deepEqual(args, [
      "run",
      "--allow-net=igneos.systems",
      "--allow-env=IGNEOS_PAYER_KEY,IGNEOS_MAX_PRICE_USDC,IGNEOS_ONBOARDING",
      `jsr:@igneos/mcp@${VERSION}/cli`,
    ]);
  } else {
    assert.deepEqual(args, [`jsr:@igneos/mcp@${VERSION}/cli`]);
  }
});

test("--list-tools reads the server once, then the cache, and --refresh bypasses it", async () => {
  await withCache(async (env) => {
    const first = fakeTransport(catalog());
    const a = harness(env, first.transport, { now: () => 1_000_000 });
    assert.equal(await main(["--list-tools"], a.io), 0);
    const listed = JSON.parse(a.out.join(""));
    assert.equal(listed.cached, false);
    assert.equal(listed.toolCount, 2);
    assert.equal(listed.fetchedAt, new Date(1_000_000).toISOString());
    assert.deepEqual(listed.tools.map((t: { name: string; priceUSDC: string }) => [t.name, t.priceUSDC]), [["alpha", "0.002"], ["beta", "0.1"]]);

    const none = fakeTransport([]);
    const b = harness(env, none.transport, { now: () => 1_000_000 + 60_000 });
    assert.equal(await main(["--list-tools", "--names"], b.io), 0);
    assert.equal(none.requests.length, 0, "served from the cache");
    assert.equal(b.out.join(""), "alpha\t0.002 USDC\talpha title\nbeta\t0.1 USDC\tbeta title\n");

    const again = fakeTransport(catalog());
    const c = harness(env, again.transport, { now: () => 1_000_000 + 120_000 });
    assert.equal(await main(["--list-tools", "--refresh"], c.io), 0);
    assert.equal(again.requests.length, 3, "--refresh reads the server");
    assert.equal(JSON.parse(c.out.join("")).cached, false);

    const expired = fakeTransport(catalog());
    const d = harness(env, expired.transport, { now: () => 1_000_000 + 120_000 + 300_000 });
    assert.equal(await main(["--list-tools"], d.io), 0);
    assert.equal(expired.requests.length, 3, "a stale cache is refreshed");
  });
});

test("--list-tools still works when no cache location is available", async () => {
  const h = harness({ HOME: "/nonexistent-igneos-test/\u0000" }, fakeTransport(catalog()).transport);
  assert.equal(await main(["--list-tools"], h.io), 0);
  assert.equal(JSON.parse(h.out.join("")).toolCount, 2);
});

test("--doctor reports a healthy catalog without calling a tool", async () => {
  await withCache(async (env) => {
    const { transport, bodies } = fakeTransport(catalog());
    const secret = "0x" + "5e".repeat(32);
    const h = harness({ ...env, IGNEOS_PAYER_KEY: secret, IGNEOS_MAX_PRICE_USDC: "0.05" }, transport);
    assert.equal(await main(["--doctor"], h.io), 0);
    const report = JSON.parse(h.out.join(""));
    assert.equal(report.ok, true);
    assert.equal(report.version, VERSION);
    assert.equal(report.endpoint, "https://igneos.systems/mcp.php");
    assert.equal(report.toolCount, 2);
    assert.deepEqual(report.prices, { minUSDC: "0.002", maxUSDC: "0.1", priced: 2 });
    assert.equal(report.paidProbe, false);
    assert.deepEqual(report.checks.map((c: { name: string; ok: boolean }) => [c.name, c.ok]), [["initialize", true], ["tools/list", true], ["prices", true], [
      "cache",
      true,
    ], ["payment settings", true]]);
    assert.match(report.checks[4].detail, /IGNEOS_PAYER_KEY set; IGNEOS_MAX_PRICE_USDC = 0\.05/);
    assert.equal(h.out.join("").includes(secret), false, "the key is never printed");
    assert.equal(bodies().some((body) => body.includes("tools/call")), false);
  });
});

test("--doctor fails when the service is down, a price is missing or below the floor, or the ceiling is invalid", async () => {
  await withCache(async (env) => {
    const down = harness(env, fakeTransport([{ status: 503 }, { status: 503 }, { status: 503 }]).transport);
    assert.equal(await main(["--doctor"], down.io), 1);
    const report = JSON.parse(down.out.join(""));
    assert.equal(report.ok, false);
    assert.equal(report.toolCount, 0);
    assert.match(report.checks[0].detail, /initialize failed/);

    const unpriced = harness(
      env,
      fakeTransport([initialized(), { status: 202 }, result(2, { tools: [tool("a", "0.002", "2000"), { name: "free" }] })]).transport,
    );
    assert.equal(await main(["--doctor"], unpriced.io), 1);
    assert.match(JSON.parse(unpriced.out.join("")).checks[2].detail, /1 without a price/);

    const cheap = harness(env, fakeTransport([initialized(), { status: 202 }, result(2, { tools: [tool("a", "0.001", "1000")] })]).transport);
    assert.equal(await main(["--doctor"], cheap.io), 1);

    const empty = harness(env, fakeTransport([initialized(), { status: 202 }, result(2, { tools: [] })]).transport);
    assert.equal(await main(["--doctor"], empty.io), 1);

    const ceiling = harness({ ...env, IGNEOS_MAX_PRICE_USDC: "lots" }, fakeTransport(catalog()).transport);
    assert.equal(await main(["--doctor"], ceiling.io), 1);
    assert.match(JSON.parse(ceiling.out.join("")).checks[4].detail, /not a plain USDC amount/);
  });
});

test("--check-wallet prints the report and reads a balance only for a public address", async () => {
  const calls: string[] = [];
  const fetch = (input: string): Promise<Response> => (calls.push(input), Promise.resolve(new Response(JSON.stringify({ result: "0x1e8480" }))));
  const none = harness({}, undefined, { fetch });
  assert.equal(await main(["--check-wallet"], none.io), 0);
  assert.equal(JSON.parse(none.out.join("")).balanceVerified, false);
  assert.equal(calls.length, 0);
  const funded = harness({ IGNEOS_PAYER_ADDRESS: "0x" + "12".repeat(20) }, undefined, { fetch });
  assert.equal(await main(["--check-wallet"], funded.io), 0);
  const report = JSON.parse(funded.out.join(""));
  assert.equal(report.usdcBalance, "2");
  assert.equal(report.callsAtMinimumPrice, "1000");
  assert.deepEqual(calls, ["https://mainnet.base.org"]);
});

test("a failure in a diagnostic is one stderr line and exit code 1", async () => {
  const h = harness({}, fakeTransport([{ status: 500 }, { status: 500 }, { status: 500 }]).transport);
  assert.equal(await main(["--list-tools", "--refresh"], h.io), 1);
  assert.deepEqual(h.out, []);
  assert.match(h.err.join(""), /^igneos-mcp: initialize failed: .*\n$/);
});
