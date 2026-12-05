# MCP client compatibility

Igneos tools are served over Streamable HTTP at `https://igneos.systems/mcp.php`. Clients that support remote HTTP MCP servers can connect to that URL directly. Clients that only run local stdio servers can use the Node.js, Python or Deno transport in this folder. For additional source-built local clients, see the [Go transport](go/README.md) and [Rust transport](rust/README.md).

Each tool call costs a fixed amount of USDC, paid through x402. Prices start at $0.002. A client can discover and list tools without paying. To run a paid tool, the client must sign an x402 payment and place it in `params._meta["x402/payment"]`. None of the clients below sign x402 payments by default. If a call is made without a payment, the server returns the exact price and payment terms, and the local transport adds onboarding steps in `result._meta["igneos/onboarding"]`.

## Verified behaviour (2026-12-03)

| Check | Node.js transport | Python transport | Deno transport |
|---|---|---|---|
| `initialize` against the live server | Pass (protocol 2025-06-18 and 2025-11-25) | Pass (2025-06-18) | Pass (2025-11-25) |
| `tools/list` with every page | Pass, 124 tools | Pass, 124 tools | Pass, 131 tools |
| Unsigned `tools/call` returns the x402 quote and onboarding | Pass | Covered by offline tests | Pass |
| Signed call forwarded unchanged and never retried | Offline fixture tests | Offline fixture tests | Offline fixture tests |
| Spending ceiling stops a signed call before it is sent | Offline fixture tests (declared amount preflight) | Not available | Offline fixture tests |
| Expired session renewed for unsigned requests | Not available | Not available | Offline fixture tests |
| `--doctor`, `--list-tools`, `--check-wallet` | Pass | Not available | Pass, including the read-only USDC balance lookup on Base |

The tool count is the size of the catalog when each transport was checked; the live service is the reference. Browse the [machine-readable paid product index](../agent-skills-index.json) for tool names and prices.

The Rust transport ([rust/](rust)) passed the same live checks on 2026-12-03: `initialize` (2025-06-18), `tools/list` with 127 tools, an unsigned `tools/call` returning the exact 0.002 USDC quote with onboarding, and `--doctor`, `--list-tools`, `--check-wallet`. Signed calls are covered by offline fixture tests only.

We ran these checks with a headless stdio harness. We have not tested them through each desktop app's interface. Payment support depends on the client or on an x402 signing adapter that you add. We do not claim payment support for any client until a signed call through that client has been verified.

## Client configuration

Replace `/absolute/path` with the location of your clone. These blocks use the source build because the npm and PyPI packages are not yet published. See [MCP client package status](../SHIMS.md) for current release availability.

| Client | Settings file | Status |
|---|---|---|
| Claude Desktop | `claude_desktop_config.json` | Config format documented below; discovery works over stdio |
| Cursor | `~/.cursor/mcp.json` or `.cursor/mcp.json` | Same `mcpServers` format; direct remote URL also supported |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` | Same `mcpServers` format |
| Cline | `cline_mcp_settings.json` (MCP Servers, then Configure) | Same `mcpServers` format |
| Roo Code | `mcp_settings.json` or `.roo/mcp.json` | Same `mcpServers` format |
| Continue | `config.yaml` under `mcpServers` | YAML format below |
| Zed | `settings.json` under `context_servers` | JSON format below |

### Claude Desktop, Cursor, Windsurf, Cline, Roo Code

```json
{
  "mcpServers": {
    "igneos": {
      "command": "node",
      "args": ["/absolute/path/igneos.systems/shims/npm/bin/igneos-mcp.mjs"]
    }
  }
}
```

Python alternative: `"command": "python3", "args": ["-m", "igneos_mcp"]` with `"env": {"PYTHONPATH": "/absolute/path/igneos.systems/shims/python/src"}`.

Deno alternative: `"command": "deno", "args": ["run", "--allow-net=igneos.systems", "--allow-env=IGNEOS_PAYER_KEY,IGNEOS_MAX_PRICE_USDC,IGNEOS_ONBOARDING", "/absolute/path/igneos.systems/shims/jsr/cli.ts"]`. Running `deno run /absolute/path/igneos.systems/shims/jsr/cli.ts --print-config <client>` prints the complete block for `claude-desktop`, `cursor`, `windsurf`, `cline`, `roo-code`, `continue` or `zed`. The two flags limit the transport to the Igneos host and to its own three settings.

Clients that accept remote servers can use the URL directly instead:

```json
{ "mcpServers": { "igneos": { "url": "https://igneos.systems/mcp.php" } } }
```

### Continue (`config.yaml`)

```yaml
mcpServers:
  - name: igneos
    command: node
    args:
      - /absolute/path/igneos.systems/shims/npm/bin/igneos-mcp.mjs
```

### Zed (`settings.json`)

```json
{
  "context_servers": {
    "igneos": {
      "command": "node",
      "args": ["/absolute/path/igneos.systems/shims/npm/bin/igneos-mcp.mjs"]
    }
  }
}
```

## Check your setup

```sh
node /absolute/path/igneos.systems/shims/npm/bin/igneos-mcp.mjs --doctor
```

`--doctor` connects, lists every tool and reports the tool count and price range. It never buys anything. With Deno: `deno run --allow-net=igneos.systems --allow-env --allow-read --allow-write /absolute/path/igneos.systems/shims/jsr/cli.ts --doctor`.
