"""Read-only diagnostics for the Igneos MCP transport. None of these commands can purchase."""
import json
import os
import sys
import tempfile
import time
from pathlib import Path

from .bridge import Bridge, onboarding

VERSION = "0.1.0"
ENDPOINT = "https://igneos.systems/mcp.php"
MAX_PAGES = 20
CACHE_TTL = 300
ACTIONS = ("--doctor", "--list-tools", "--check-wallet", "--help", "--version")
USAGE = f"""igneos-mcp {VERSION} - local stdio MCP transport for {ENDPOINT}

Usage:
  igneos-mcp                      Run as an MCP stdio server (newline-delimited JSON-RPC 2.0)
  igneos-mcp --doctor             Initialize and list tools; report health. Never purchases.
  igneos-mcp --list-tools [--refresh]
                                  Print all tools with x402 prices (cached 5 minutes)
  igneos-mcp --check-wallet       Show payment configuration presence and onboarding steps
  igneos-mcp --help | --version

Tool calls are paid per call in USDC via x402 (from $0.002). This transport
never reads keys or signs; a payment-capable client supplies the signed
payload in params._meta["x402/payment"]. Docs: https://igneos.systems/
"""


def cache_file():
    base = os.environ.get("XDG_CACHE_HOME") or str(Path.home() / ".cache")
    return Path(base) / "igneos-mcp" / "tools-py.json"


def read_cache(path=None, now=None):
    try:
        data = json.loads((path or cache_file()).read_text())
        if (now or time.time()) - data["fetchedAt"] < CACHE_TTL and isinstance(data["tools"], list):
            return data
    except (OSError, ValueError, KeyError, TypeError):
        pass
    return None


def write_cache(data, path=None):
    """Public discovery data only. Written atomically, owner-readable."""
    path = path or cache_file()
    try:
        path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        fd, tmp = tempfile.mkstemp(dir=str(path.parent))
        with os.fdopen(fd, "w") as handle:
            json.dump(data, handle)
        os.replace(tmp, path)
    except OSError:
        pass


def discover(bridge=None):
    """initialize, then follow tools/list cursors. Never sends tools/call."""
    bridge = bridge or Bridge()
    counter = [0]

    def call(method, params):
        counter[0] += 1
        raw = bridge.handle(json.dumps({"jsonrpc": "2.0", "id": counter[0], "method": method,
                                        "params": params}).encode())
        return json.loads(raw)

    started = time.time()
    init = call("initialize", {"protocolVersion": "2025-11-25", "capabilities": {},
                               "clientInfo": {"name": "igneos-mcp-cli", "version": VERSION}})
    if not isinstance(init.get("result"), dict):
        raise RuntimeError((init.get("error") or {}).get("message") or "initialize failed")
    bridge.handle(b'{"jsonrpc":"2.0","method":"notifications/initialized"}')
    tools, cursor, pages = [], None, 0
    while True:
        listing = call("tools/list", {"cursor": cursor} if cursor else {})
        result = listing.get("result")
        if not isinstance(result, dict) or not isinstance(result.get("tools"), list):
            raise RuntimeError((listing.get("error") or {}).get("message") or "tools/list failed")
        tools.extend(result["tools"])
        pages += 1
        cursor = result.get("nextCursor") if isinstance(result.get("nextCursor"), str) and result.get("nextCursor") else None
        if not cursor or pages >= MAX_PAGES:
            break
    return {"endpoint": ENDPOINT, "protocolVersion": init["result"].get("protocolVersion"),
            "server": init["result"].get("serverInfo"), "tools": tools, "pages": pages,
            "truncated": bool(cursor), "latencyMs": int((time.time() - started) * 1000),
            "fetchedAt": time.time()}


def price(tool):
    meta = tool.get("_meta") if isinstance(tool, dict) else None
    entry = meta.get("x402/price") if isinstance(meta, dict) else None
    return entry if isinstance(entry, dict) else {}


def price_range(tools):
    values = []
    for tool in tools:
        try:
            values.append(float(price(tool).get("usd")))
        except (TypeError, ValueError):
            pass
    if not values:
        return None
    return {"minUSDC": f"{min(values):.3f}", "maxUSDC": f"{max(values):.3f}", "priced": len(values)}


def main(argv, out=sys.stdout, err=sys.stderr, env=os.environ, discover_fn=discover):
    action = next((a for a in argv if a in ACTIONS), None)
    if action is None or any(a not in ACTIONS + ("--refresh",) for a in argv):
        err.write(USAGE)
        return 2
    if action == "--help":
        out.write(USAGE)
        return 0
    if action == "--version":
        out.write(VERSION + "\n")
        return 0
    if action == "--check-wallet":
        json.dump({"payerKeyConfigured": bool(env.get("IGNEOS_PAYER_KEY")),
                   "priceCeilingConfigured": bool(env.get("IGNEOS_MAX_PRICE_USDC")),
                   "priceCeilingUSDC": env.get("IGNEOS_MAX_PRICE_USDC"),
                   "balanceVerified": False, "transportSigns": False,
                   "onboarding": onboarding()}, out, indent=2)
        out.write("\n")
        return 0
    try:
        data = read_cache() if action == "--list-tools" and "--refresh" not in argv else None
        cached = data is not None
        if data is None:
            data = discover_fn()
            write_cache(data)
    except Exception as exc:
        err.write("Igneos diagnostics failed: " + str(exc) + "\n")
        return 1
    if action == "--list-tools":
        json.dump({"endpoint": data["endpoint"], "cached": cached, "truncated": data["truncated"],
                   "tools": [{"name": t.get("name"), "title": t.get("title"),
                              "description": t.get("description", ""),
                              "priceUSDC": price(t).get("usd"), "network": price(t).get("network"),
                              "inputSchema": t.get("inputSchema")} for t in data["tools"]]}, out, indent=2)
    else:
        server = data.get("server")
        json.dump({"ok": True, "version": VERSION, "python": sys.version.split()[0],
                   "endpoint": data["endpoint"], "protocolVersion": data["protocolVersion"],
                   "server": server.get("name") if isinstance(server, dict) else None,
                   "toolCount": len(data["tools"]), "pages": data["pages"],
                   "truncated": data["truncated"], "prices": price_range(data["tools"]),
                   "latencyMs": data["latencyMs"],
                   "paymentConfigured": bool(env.get("IGNEOS_PAYER_KEY")), "paidProbe": False}, out, indent=2)
    out.write("\n")
    return 0
