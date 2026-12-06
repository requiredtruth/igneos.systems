# Igneos MCP (Python)

Local stdio transport that connects any MCP client to the paid Igneos Systems tool catalog at `https://igneos.systems/mcp.php`. Python 3.10 or newer, no dependencies. Tools are paid per call in USDC through x402, from $0.002. Discovery (listing tools and prices) costs nothing.

Browse the [machine-readable paid product index](../../agent-skills-index.json) for tool names and prices.

Registry publication is pending. Until `igneos-mcp` is on PyPI, run it from a clone of this repository. See [package release status](../../SHIMS.md) for current availability.

## Run

```sh
git clone https://github.com/requiredtruth/igneos.systems
cd igneos.systems/shims/python
PYTHONPATH=src python -m igneos_mcp --doctor
```

After publication the same commands will be `uvx igneos-mcp --doctor` or `pipx run igneos-mcp --doctor`.

## Commands

| Command | What it does |
|---|---|
| `igneos-mcp` | Runs the MCP stdio server (newline-delimited JSON-RPC 2.0). |
| `igneos-mcp --doctor` | Initializes, lists every tool page, reports tool count, price range and latency. Never purchases. |
| `igneos-mcp --list-tools [--refresh]` | Prints every tool with its USDC price and input schema. Cached for five minutes; `--refresh` bypasses the cache. |
| `igneos-mcp --check-wallet` | Reports whether payment settings are present and prints the setup steps. Never prints a key or claims a balance. |
| `igneos-mcp --help`, `--version` | Usage and version. |

## Configure your client

Claude Desktop (`claude_desktop_config.json`), Cursor (`~/.cursor/mcp.json`), Windsurf (`~/.codeium/windsurf/mcp_config.json`) and Cline (`cline_mcp_settings.json`) all accept this block. Use the absolute path of your clone:

```json
{
  "mcpServers": {
    "igneos": {
      "command": "python3",
      "args": ["-m", "igneos_mcp"],
      "env": { "PYTHONPATH": "/absolute/path/igneos.systems/shims/python/src" }
    }
  }
}
```

More clients and the compatibility matrix: [../CLIENTS.md](../CLIENTS.md).

## Paying for calls

See the [first paid call guide](../../FIRST-PAID-CALL.md) for an unsigned quote and an example receipt.

An unsigned tool call returns the server's x402 payment challenge (exact price, network and recipient) together with setup steps in `result._meta["igneos/onboarding"]`, so an assistant can explain to its operator what is needed:

1. Create a dedicated Base wallet in trusted wallet software.
2. Fund it with a small amount of native USDC on Base.
3. Store `IGNEOS_PAYER_KEY` privately in a trusted local x402 signer, never in chat or a remote request.
4. Set `IGNEOS_MAX_PRICE_USDC` in that signer as the per-call ceiling.
5. Pass the signed PaymentPayload in `params._meta["x402/payment"]`.

This transport does not read keys, sign, or hold funds. The server's quote is authoritative.

## Behavior

- Fixed endpoint: requests go only to `https://igneos.systems/mcp.php`.
- `Mcp-Session-Id` and the negotiated protocol version are forwarded after `initialize`; an expired session asks the client to initialize again.
- Unsigned `ping` and `tools/list` retry up to twice with exponential backoff. Signed calls are never resent; an unknown outcome is reported as such.
- Requests are limited to 64 KB and responses to 8 MB. Only JSON-RPC goes to stdout; diagnostics go to stderr.
- JSON responses only; no SSE streaming.

## Test

```sh
PYTHONPATH=src python -m unittest discover -s tests -v
```
