/**
 * Command line for the Igneos MCP transport.
 *
 * With no arguments it runs as an MCP stdio server. The diagnostic flags
 * print JSON to stdout and never start a payment.
 *
 * @module
 */

import process from "node:process";
import { fileURLToPath } from "node:url";
import { type BridgeOptions, makeBridge } from "./bridge.ts";
import { cachePath, readCache, writeCache } from "./cache.ts";
import { CACHE_TTL_MS, DOCS_URL, ENDPOINT, ENV, MIN_PRICE_USDC, VERSION } from "./constants.ts";
import { discover, type Discovery, priceRange, summarizeTools, toolPriceAtomic } from "./discovery.ts";
import { type EnvReader, priceCeiling, usdcToAtomic } from "./onboarding.ts";
import { serve } from "./stdio.ts";
import { type FetchLike, userAgent } from "./transport.ts";
import { checkWallet } from "./wallet.ts";

/** Everything the command line touches, so tests can replace it. */
export interface CliIo {
  /** Environment reader. */
  env: EnvReader;
  /** Writes text to stdout. */
  out: (text: string) => void;
  /** Writes text to stderr. */
  err: (text: string) => void;
  /** Bridge collaborators (transport, timing). */
  bridge?: BridgeOptions;
  /** `fetch` replacement for the balance read. */
  fetch?: FetchLike;
  /** Clock. */
  now?: () => number;
  /** How this program was started, for `--print-config`. */
  entry?: string;
  /** Runs the stdio server; replaced in tests. */
  serve?: () => Promise<void>;
}

/** MCP clients that `--print-config` knows how to configure. */
export const CLIENTS = ["claude-desktop", "cursor", "windsurf", "cline", "roo-code", "continue", "zed"] as const;

/** A supported client name. */
export type ClientName = typeof CLIENTS[number];

/** Read the process environment. Returns `undefined` when access is denied. */
export function processEnv(): EnvReader {
  return (name: string): string | undefined => {
    try {
      const value = process.env[name];
      return typeof value === "string" ? value : undefined;
    } catch {
      return undefined;
    }
  };
}

/** The usage text printed by `--help`. */
export function usage(): string {
  return `igneos-mcp ${VERSION} - local stdio MCP transport for ${ENDPOINT}

Usage:
  igneos-mcp                        Run as an MCP stdio server (newline-delimited JSON-RPC 2.0)
  igneos-mcp --doctor               Connect, list every tool and report health. Never purchases.
  igneos-mcp --list-tools [--refresh] [--names]
                                    Print every tool with its exact price (cached ${CACHE_TTL_MS / 60000} minutes)
  igneos-mcp --check-wallet         Report payment settings and, with ${ENV.payerAddress}, the USDC balance
  igneos-mcp --print-config <client>
                                    Print a ready configuration block for one of:
                                    ${CLIENTS.join(", ")}
  igneos-mcp --help | --version

Environment:
  ${ENV.maxPrice}   Most you allow per call, in USDC. A signed call above it is not sent.
  ${ENV.payerAddress}    Public wallet address for the read-only balance check.
  ${ENV.payerKey}        Belongs to your x402 signing client. This transport only checks that it is set.
  ${ENV.onboarding}=off     Pass payment challenges through without added guidance.

Tool calls are paid per call in USDC through x402, from ${MIN_PRICE_USDC} USDC. Listing tools is not
charged. This transport never signs: a payment-capable MCP client supplies the signed payment in
params._meta["x402/payment"]. Prices and documentation: ${DOCS_URL}
`;
}

/** How to start this program again, as a command and arguments. */
export function launchCommand(entry: string | undefined): { command: string; args: string[] } {
  const g = globalThis as { Deno?: unknown; Bun?: unknown };
  const target = entry && entry.startsWith("file:") ? fileURLToPath(entry) : `jsr:@igneos/mcp@${VERSION}/cli`;
  if (g.Deno !== undefined) {
    return {
      command: "deno",
      args: ["run", "--allow-net=igneos.systems", `--allow-env=${ENV.payerKey},${ENV.maxPrice},${ENV.onboarding}`, target],
    };
  }
  return { command: g.Bun !== undefined ? "bun" : "node", args: [target] };
}

/** Render the configuration block for one MCP client. */
export function clientConfig(client: ClientName, entry: string | undefined): string {
  const { command, args } = launchCommand(entry);
  const server = { command, args, env: { [ENV.maxPrice]: "0.05" } };
  if (client === "continue") {
    const lines = ["mcpServers:", "  - name: igneos", `    command: ${command}`, "    args:"];
    for (const arg of args) lines.push(`      - ${JSON.stringify(arg)}`);
    lines.push("    env:", `      ${ENV.maxPrice}: "0.05"`);
    return lines.join("\n") + "\n";
  }
  const key = client === "zed" ? "context_servers" : "mcpServers";
  return JSON.stringify({ [key]: { igneos: server } }, null, 2) + "\n";
}

const FILES: Record<ClientName, string> = {
  "claude-desktop": "claude_desktop_config.json (Settings, Developer, Edit Config)",
  "cursor": "~/.cursor/mcp.json or .cursor/mcp.json in a project",
  "windsurf": "~/.codeium/windsurf/mcp_config.json",
  "cline": "cline_mcp_settings.json (MCP Servers, Configure)",
  "roo-code": "mcp_settings.json or .roo/mcp.json in a project",
  "continue": "config.yaml",
  "zed": "settings.json",
};

async function catalog(io: CliIo, refresh: boolean): Promise<{ data: Discovery; cached: boolean; cacheWritten: boolean; cacheFile: string | null }> {
  const now = io.now ?? Date.now;
  const file = cachePath(io.env);
  if (!refresh) {
    const hit = await readCache(file, now());
    if (hit) return { data: hit, cached: true, cacheWritten: false, cacheFile: file };
  }
  const data = await discover(makeBridge({ ...io.bridge, env: io.env }), now);
  const cacheWritten = await writeCache(file, data);
  return { data, cached: false, cacheWritten, cacheFile: file };
}

async function doctor(io: CliIo): Promise<number> {
  const checks: { name: string; ok: boolean; detail: string }[] = [];
  let data: Discovery | null = null;
  let cacheWritten = false;
  let cacheFile: string | null = null;
  try {
    const result = await catalog(io, true);
    data = result.data;
    cacheWritten = result.cacheWritten;
    cacheFile = result.cacheFile;
    checks.push({ name: "initialize", ok: data.protocolVersion !== null, detail: `protocol ${data.protocolVersion ?? "not negotiated"}` });
    checks.push({
      name: "tools/list",
      ok: data.tools.length > 0 && !data.truncated,
      detail: `${data.tools.length} tools in ${data.pages} page(s)${data.truncated ? ", more pages were not read" : ""}`,
    });
  } catch (error) {
    checks.push({ name: "initialize", ok: false, detail: error instanceof Error ? error.message : "discovery failed" });
  }
  const prices = data ? priceRange(data.tools) : null;
  if (data) {
    const floor = usdcToAtomic(MIN_PRICE_USDC) ?? 0n;
    const unpriced = data.tools.filter((tool) => toolPriceAtomic(tool) === null).length;
    const below = data.tools.filter((tool) => {
      const price = toolPriceAtomic(tool);
      return price !== null && price < floor;
    }).length;
    checks.push({
      name: "prices",
      ok: prices !== null && unpriced === 0 && below === 0,
      detail: prices
        ? `${prices.minUSDC} to ${prices.maxUSDC} USDC per call; ${prices.priced} priced, ${unpriced} without a price`
        : "no tool advertises a price",
    });
  }
  checks.push({
    name: "cache",
    ok: true,
    detail: cacheFile === null
      ? "no cache directory available; --list-tools will always read the server"
      : cacheWritten
      ? `written to ${cacheFile}`
      : `could not write ${cacheFile}; --list-tools will always read the server`,
  });
  const ceiling = priceCeiling(io.env);
  const keyConfigured = (io.env(ENV.payerKey) ?? "") !== "";
  checks.push({
    name: "payment settings",
    ok: ceiling !== "invalid",
    detail: ceiling === "invalid"
      ? `${ENV.maxPrice} is not a plain USDC amount`
      : `${ENV.payerKey} ${keyConfigured ? "set" : "not set"}; ${ENV.maxPrice} ${
        ceiling === null ? "not set" : `= ${ceiling.text}`
      }. Run --check-wallet for setup steps.`,
  });
  const ok = checks.every((check) => check.ok);
  io.out(
    JSON.stringify(
      {
        ok,
        version: VERSION,
        client: userAgent(),
        endpoint: ENDPOINT,
        protocolVersion: data?.protocolVersion ?? null,
        server: data?.server ?? null,
        toolCount: data?.tools.length ?? 0,
        prices,
        latencyMs: data?.latencyMs ?? null,
        paidProbe: false,
        checks,
      },
      null,
      2,
    ) + "\n",
  );
  return ok ? 0 : 1;
}

/**
 * Run the command line.
 *
 * @param argv Arguments after the program name.
 * @param io Replaceable input and output collaborators.
 * @returns The process exit code: 0 success, 1 failure, 2 usage error.
 */
export async function main(
  argv: string[],
  io: CliIo = { env: processEnv(), out: (t) => void process.stdout.write(t), err: (t) => void process.stderr.write(t) },
): Promise<number> {
  if (argv.length === 0) {
    await (io.serve ?? (() => serve({ ...io.bridge, env: io.env })))();
    return 0;
  }
  const flags = new Set<string>();
  let client: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--print-config") {
      client = argv[++i];
      flags.add("--print-config");
    } else if (arg.startsWith("--print-config=")) {
      client = arg.slice("--print-config=".length);
      flags.add("--print-config");
    } else if (arg === "-h") flags.add("--help");
    else if (arg === "-V") flags.add("--version");
    else flags.add(arg);
  }
  const actions = ["--help", "--version", "--doctor", "--list-tools", "--check-wallet", "--print-config"].filter((a) => flags.has(a));
  const modifiers = ["--refresh", "--names"];
  const unknown = [...flags].filter((f) => !actions.includes(f) && !modifiers.includes(f));
  if (actions.length !== 1 || unknown.length > 0) {
    io.err(usage());
    return 2;
  }
  const action = actions[0];
  try {
    if (action === "--help") {
      io.out(usage());
      return 0;
    }
    if (action === "--version") {
      io.out(VERSION + "\n");
      return 0;
    }
    if (action === "--print-config") {
      if (!client || !(CLIENTS as readonly string[]).includes(client)) {
        io.err(`Choose one client: ${CLIENTS.join(", ")}\n`);
        return 2;
      }
      io.err(`Add this to ${FILES[client as ClientName]}:\n`);
      io.out(clientConfig(client as ClientName, io.entry));
      return 0;
    }
    if (action === "--check-wallet") {
      io.out(JSON.stringify(await checkWallet(io.env, io.fetch), null, 2) + "\n");
      return 0;
    }
    if (action === "--doctor") return await doctor(io);
    const { data, cached } = await catalog(io, flags.has("--refresh"));
    const tools = summarizeTools(data.tools);
    if (flags.has("--names")) {
      io.out(tools.map((tool) => `${tool.name}\t${tool.priceUSDC ?? "?"} USDC\t${tool.title ?? ""}`).join("\n") + "\n");
      return 0;
    }
    io.out(
      JSON.stringify(
        { endpoint: data.endpoint, cached, fetchedAt: new Date(data.fetchedAt).toISOString(), truncated: data.truncated, toolCount: tools.length, tools },
        null,
        2,
      ) + "\n",
    );
    return 0;
  } catch (error) {
    io.err(`igneos-mcp: ${error instanceof Error ? error.message : "failed"}\n`);
    return 1;
  }
}
