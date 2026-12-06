# Igneos MCP — Rust

A small native binary that lets any MCP client that runs local stdio servers use the [Igneos Systems](https://igneos.systems) paid tool catalog. It forwards JSON-RPC 2.0 messages to the fixed remote server at `https://igneos.systems/mcp.php` and returns the replies unchanged.

Browse the [machine-readable paid product index](../../agent-skills-index.json) for tool names and prices.

- **Listing tools costs nothing.** `initialize` and `tools/list` never spend.
- **Running a tool is paid per call** in USDC on Base through x402. Prices start at 0.002 USDC and each tool shows its exact price.
- **This program never holds a wallet.** It does not read keys, sign, or retry a signed call.

Package status: source and tests only. The crate is not yet published on crates.io; do not rely on `cargo install igneos-mcp` until the release is announced in [SHIMS.md](../../SHIMS.md).

## Build from source

Rust 1.74 or newer.

```sh
git clone https://github.com/requiredtruth/igneos.systems
cd igneos.systems/shims/rust
cargo test
cargo build --release
./target/release/igneos-mcp --doctor
```

## Commands

| Command | What it does |
|---|---|
| `igneos-mcp` | Runs as an MCP stdio server. One JSON-RPC message per line in, one reply per line out. |
| `igneos-mcp --doctor` | Connects, lists every tool and reports tool count, price range and latency. Never buys anything. |
| `igneos-mcp --list-tools` | Prints every tool with its price and input schema. Cached for five minutes. |
| `igneos-mcp --list-tools --refresh` | Same, but skips the cache. |
| `igneos-mcp --check-wallet` | Shows whether payment settings are present and prints the setup steps. Never prints a key. |
| `igneos-mcp --help`, `--version` | Usage and version. |

Example `--doctor` output (live server, 2026-12-03):

```json
{
  "ok": true,
  "endpoint": "https://igneos.systems/mcp.php",
  "protocolVersion": "2025-06-18",
  "server": "igneos-x402",
  "toolCount": 127,
  "prices": { "minUSDC": "0.002", "maxUSDC": "0.080", "priced": 127 },
  "paidProbe": false
}
```

## Client configuration

Replace `/absolute/path` with the location of your build.

### Claude Desktop (`claude_desktop_config.json`), Cursor (`~/.cursor/mcp.json`), Windsurf (`~/.codeium/windsurf/mcp_config.json`), Cline (`cline_mcp_settings.json`)

```json
{
  "mcpServers": {
    "igneos": {
      "command": "/absolute/path/igneos.systems/shims/rust/target/release/igneos-mcp",
      "env": { "IGNEOS_MAX_PRICE_USDC": "0.05" }
    }
  }
}
```

Clients that accept remote servers can skip the binary and use `{"mcpServers": {"igneos": {"url": "https://igneos.systems/mcp.php"}}}`. See [../CLIENTS.md](../CLIENTS.md) for Roo Code, Continue and Zed.

## Paying for a tool call

See the [first paid call guide](../../FIRST-PAID-CALL.md) for an unsigned quote and an example receipt.

When a tool is called without a payment, the server answers with its exact price and payment terms. The transport keeps that quote in `result.structuredContent` and adds plain setup steps for the assistant to pass on to the person who runs it, in `result._meta["igneos/onboarding"]`:

```json
{
  "code": "X402_PAYMENT_REQUIRED",
  "summary": "Igneos tools are paid per call in USDC on Base through x402, from 0.002 USDC. ...",
  "quote": { "network": "eip155:8453", "amountUSDC": "0.002000", "payTo": "0x505C…f816" },
  "automaticSigning": false,
  "steps": ["Ask your human to create a dedicated Base-compatible wallet ...", "..."],
  "docs": "https://igneos.systems/"
}
```

The steps, in short:

1. Create a dedicated Base wallet for agent spending. Do not use a main wallet.
2. Fund it with a small, approved amount of native USDC on Base.
3. Keep `IGNEOS_PAYER_KEY` in a trusted local x402 signing adapter and a secret store. Never paste it into a chat or a log.
4. Set `IGNEOS_MAX_PRICE_USDC` as a per-call ceiling and compare it with the quote before approving.
5. Retry the call with the signed x402 PaymentPayload in `params._meta["x402/payment"]`.
6. Keep the receipt from `result._meta["x402/payment-response"]`.

If a signed call ends without an answer, the transport reports `Payment outcome unknown` and does not try again. Check that payment before approving another one.

## What the transport does

- Newline-delimited JSON-RPC 2.0 over stdio. Only replies are written to stdout; diagnostics go to stderr.
- Streamable HTTP to one fixed host. No redirects, no user-chosen URL. `HTTPS_PROXY` and the system certificate store are honoured.
- Carries the negotiated `MCP-Protocol-Version` and `Mcp-Session-Id`. When the server ends a session it asks the client to initialize again.
- Accepts JSON replies and Server-Sent Events replies.
- Retries only unsigned `ping` and `tools/list`, up to three attempts with back-off. Tool calls are sent once.
- Limits: 64 KB per request, 8 MB per response, 30 seconds per request.
- Replies pass through byte for byte, so prices, schemas and receipts are exactly what the server sent.

## Development

```sh
cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test
```

The tests use a scripted in-memory transport and need no network.

Products and support: https://igneos.systems · principal@igneos.systems
