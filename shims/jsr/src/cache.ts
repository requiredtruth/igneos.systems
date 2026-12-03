/**
 * Local cache of the public tool catalog, used by `--list-tools`.
 *
 * Only public discovery data is stored. The cache never holds keys, payment
 * payloads or receipts, and a damaged or foreign file is ignored.
 *
 * @module
 */

import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { CACHE_TTL_MS, ENDPOINT } from "./constants.ts";
import type { Discovery } from "./discovery.ts";
import { isObject } from "./jsonrpc.ts";
import type { EnvReader } from "./onboarding.ts";

const CACHE_FILE = "tools-jsr-v1.json";

/**
 * The directory that holds the cache file, or `null` when it cannot be
 * determined (for example when the runtime denies environment access).
 */
export function cacheDirectory(env: EnvReader, platform: string = process.platform): string | null {
  try {
    if (platform === "win32") {
      const local = env("LOCALAPPDATA");
      return local ? join(local, "igneos-mcp", "Cache") : null;
    }
    const xdg = env("XDG_CACHE_HOME");
    if (xdg && xdg.startsWith("/")) return join(xdg, "igneos-mcp");
    const home = env("HOME") || homedir();
    return home ? join(home, ".cache", "igneos-mcp") : null;
  } catch {
    return null;
  }
}

/** Full path of the cache file, or `null` when no cache directory is available. */
export function cachePath(env: EnvReader, platform: string = process.platform): string | null {
  const directory = cacheDirectory(env, platform);
  return directory === null ? null : join(directory, CACHE_FILE);
}

function isDiscovery(value: unknown): value is Discovery {
  return isObject(value) && value.endpoint === ENDPOINT && Array.isArray(value.tools) && value.tools.every(isObject) &&
    typeof value.fetchedAt === "number" && Number.isFinite(value.fetchedAt) && typeof value.pages === "number" &&
    typeof value.truncated === "boolean";
}

/**
 * Read a fresh cached catalog.
 *
 * @param path Cache file path.
 * @param now Current time in milliseconds.
 * @param ttl Maximum age in milliseconds.
 * @returns The cached catalog, or `null` when absent, stale, damaged or unreadable.
 */
export async function readCache(path: string | null, now: number = Date.now(), ttl: number = CACHE_TTL_MS): Promise<Discovery | null> {
  if (path === null) return null;
  try {
    const parsed: unknown = JSON.parse(await readFile(path, "utf8"));
    if (!isDiscovery(parsed)) return null;
    const age = now - parsed.fetchedAt;
    return age >= 0 && age < ttl ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Store a catalog atomically with owner-only permissions.
 *
 * @param path Cache file path.
 * @param data Catalog to store.
 * @returns True when the file was written.
 */
export async function writeCache(path: string | null, data: Discovery): Promise<boolean> {
  if (path === null) return false;
  const temporary = `${path}.${process.pid}.${Date.now()}.tmp`;
  try {
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    await writeFile(temporary, JSON.stringify(data), { mode: 0o600, flag: "wx" });
    await rename(temporary, path);
    return true;
  } catch {
    try {
      await rm(temporary, { force: true });
    } catch { /* nothing to clean up */ }
    return false;
  }
}
