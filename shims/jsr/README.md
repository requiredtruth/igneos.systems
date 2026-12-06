# Igneos MCP (Deno / JSR)

Local stdio transport for the paid [Igneos Systems](https://igneos.systems) MCP tool catalog. It lets MCP clients that only start local programs (Claude
Desktop, Cursor, Windsurf, Cline and others) use the remote service at `https://igneos.systems/mcp.php`.

- Listing tools is not charged. Every tool call has a fixed price in USDC, from 0.002 USDC, paid through [x402](https://www.x402.org) on Base, Polygon or
  Solana.
- The transport never signs or holds funds. A payment-capable client signs the server's exact quote; the transport forwards that one request unchanged and
  returns the receipt unchanged.
- When a call arrives without a payment, the transport returns the server's quote together with step-by-step setup instructions that an AI agent can relay to
  the person who runs it.
- The remote endpoint is fixed in the code. There is no option to point the transport at another host, and redirects are refused.

Written in TypeScript with no third-party dependencies. Checked on Deno 2.9 and Node.js 22.23. Node.js needs a version that runs TypeScript files directly
(22.18 or newer). Browse the [machine-readable paid product index](../../agent-skills-index.json) for tool names and prices.

## Run it

From a clone of this repository (works today):

```sh
cd shims/jsr
deno run --allow-net=igneos.systems --allow-env --allow-read --allow-write cli.ts --doctor
```

From JSR, once version 0.1.0 is listed at <https://jsr.io/@igneos/mcp> (see the release status in [SHIMS.md](../../SHIMS.md)):

```sh
deno run --allow-net=igneos.systems --allow-env --allow-read --allow-write jsr:@igneos/mcp/cli --doctor
```

With Node.js from a clone: `node cli.ts --doctor`.

## Configure your MCP client

`--print-config <client>` prints a ready block for `claude-desktop`, `cursor`, `windsurf`, `cline`, `roo-code`, `continue` or `zed`, using the exact way you
started the program (your clone path, or the JSR name):

```sh
deno run cli.ts --print-config claude-desktop
```

The blocks below use the JSR name. From a clone, replace `jsr:@igneos/mcp@0.1.0/cli` with the absolute path to `shims/jsr/cli.ts`. `IGNEOS_MAX_PRICE_USDC` is
the most you allow for one call; choose your own value.

### Claude Desktop

Settings, Developer, Edit Config opens `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "igneos": {
      "command": "deno",
      "args": [
        "run",
        "--allow-net=igneos.systems",
        "--allow-env=IGNEOS_PAYER_KEY,IGNEOS_MAX_PRICE_USDC,IGNEOS_ONBOARDING",
        "jsr:@igneos/mcp@0.1.0/cli"
      ],
      "env": { "IGNEOS_MAX_PRICE_USDC": "0.05" }
    }
  }
}
```

Restart Claude Desktop after saving. If Claude Desktop cannot find `deno`, use the full path printed by `which deno` (macOS and Linux) or `where deno` (Windows)
as the command.

### Cursor

`~/.cursor/mcp.json` for every project, or `.cursor/mcp.json` inside one project:

```json
{
  "mcpServers": {
    "igneos": {
      "command": "deno",
      "args": [
        "run",
        "--allow-net=igneos.systems",
        "--allow-env=IGNEOS_PAYER_KEY,IGNEOS_MAX_PRICE_USDC,IGNEOS_ONBOARDING",
        "jsr:@igneos/mcp@0.1.0/cli"
      ],
      "env": { "IGNEOS_MAX_PRICE_USDC": "0.05" }
    }
  }
}
```

Cursor also accepts the remote server directly: `{ "mcpServers": { "igneos": { "url": "https://igneos.systems/mcp.php" } } }`.

### Windsurf

`~/.codeium/windsurf/mcp_config.json`:

```json
{
  "mcpServers": {
    "igneos": {
      "command": "deno",
      "args": [
        "run",
        "--allow-net=igneos.systems",
        "--allow-env=IGNEOS_PAYER_KEY,IGNEOS_MAX_PRICE_USDC,IGNEOS_ONBOARDING",
        "jsr:@igneos/mcp@0.1.0/cli"
      ],
      "env": { "IGNEOS_MAX_PRICE_USDC": "0.05" }
    }
  }
}
```

### Cline

Open the MCP Servers panel, choose Configure, and edit `cline_mcp_settings.json`:

```json
{
  "mcpServers": {
    "igneos": {
      "command": "deno",
      "args": [
        "run",
        "--allow-net=igneos.systems",
        "--allow-env=IGNEOS_PAYER_KEY,IGNEOS_MAX_PRICE_USDC,IGNEOS_ONBOARDING",
        "jsr:@igneos/mcp@0.1.0/cli"
      ],
      "env": { "IGNEOS_MAX_PRICE_USDC": "0.05" }
    }
  }
}
```

### Roo Code, Continue and Zed

Roo Code uses the same `mcpServers` block in `mcp_settings.json` or `.roo/mcp.json`. Continue uses YAML in `config.yaml`, and Zed uses `context_servers` in
`settings.json`; `--print-config continue` and `--print-config zed` print those forms. The full client matrix is in [../CLIENTS.md](../CLIENTS.md).

## Paying for calls

1. The client calls a tool without a payment. The server answers with an x402 quote: the exact price, the accepted networks, the token and the recipient.
   Nothing runs and nothing is charged.
2. A payment-capable client signs that quote with the user's own wallet and repeats the same call with the signed x402 `PaymentPayload` in
   `params._meta["x402/payment"]`.
3. The server settles the payment, runs the tool and returns the result with the settlement receipt in `result._meta["x402/payment-response"]`.

See the [first paid call guide](../../FIRST-PAID-CALL.md) for a concrete quote and receipt example. The Deno transport forwards a payment your own client signs;
it does not sign for you.

The transport's part in this is deliberately small:

- It forwards the signed request exactly once. It never repeats a signed call, whatever the failure. When the outcome of a signed call is unknown (timeout,
  dropped connection, unreadable response) it says so and asks you to reconcile the original authorization before signing again.
- If `IGNEOS_MAX_PRICE_USDC` is set, a signed payment that authorizes more than that amount is not sent. The transport reads the amount from the payment
  (`accepted.amount` and, on EVM networks, `payload.authorization.value`; the larger one counts). If it cannot read an amount, the call is not sent either.
- It never signs. `IGNEOS_PAYER_KEY` belongs to your signing client. The transport only checks whether the variable is set so that its guidance fits your
  situation; it does not use, log or send the value.

The MCP clients listed above do not sign x402 payments on their own. Payment needs an x402-capable client or a signing adapter that you trust and run yourself.
We do not claim payment support for any client until a signed call through that client has been verified.

### What an agent sees without a payment

The server's quote is kept exactly as sent (`structuredContent` and the first content block). The transport appends one text block and adds
`result._meta["igneos/onboarding"]`:

```json
{
  "code": "X402_PAYMENT_REQUIRED",
  "stage": "payment_required",
  "summary": "This Igneos tool costs 0.002 USDC per call, paid in USDC through x402. No payment was attached, so nothing was run.",
  "chargedByThisTransport": false,
  "currency": "USDC",
  "minimumPriceUSDC": "0.002",
  "quotedPriceUSDC": "0.002",
  "options": [
    {
      "network": "eip155:8453",
      "networkName": "Base",
      "amountAtomic": "2000",
      "amountUSDC": "0.002",
      "asset": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      "payTo": "0x505C88E6Dfa6e54b8851939dBEb5303c2080f816"
    }
  ],
  "wallet": { "payerKeyConfigured": false, "priceCeilingUSDC": null, "quoteWithinCeiling": null },
  "automaticSigning": false,
  "serverReason": "payment_required",
  "steps": [
    "Create a new wallet used only for agent spending. Any Base-compatible (EVM) wallet works. Do not reuse a personal wallet.",
    "Send a small amount of USDC on Base (network eip155:8453) to that wallet. One USDC covers 500 calls at 0.002 USDC each.",
    "In the MCP server entry for Igneos, add an \"env\" block with IGNEOS_MAX_PRICE_USDC (the most you allow per call, for example 0.05). Give the new wallet's private key to your x402 signing client as IGNEOS_PAYER_KEY and keep it in that client's secret storage.",
    "Call the tool through an x402-capable MCP client. It signs the exact quote and repeats the call with the signed payment in params._meta[\"x402/payment\"].",
    "This transport only checks whether IGNEOS_PAYER_KEY is set. It never signs with it, logs it or sends it anywhere, and it never repeats a signed call. Never paste a private key into a chat.",
    "Prices, networks and examples: https://igneos.systems/"
  ],
  "settings": [
    {
      "name": "IGNEOS_MAX_PRICE_USDC",
      "where": "the \"env\" block of the Igneos entry in the MCP client configuration",
      "purpose": "The most USDC allowed for one call. A signed call above it is not sent.",
      "example": "0.05"
    }
  ],
  "retry": "Repeat the same tools/call with the signed x402 PaymentPayload in params._meta[\"x402/payment\"].",
  "docs": "https://igneos.systems/",
  "support": "principal@igneos.systems"
}
```

The example is shortened: the real payload lists every network the server offered and all three settings. The price, networks and recipient always come from the
server's quote for that call, and that quote is authoritative. The same guidance is returned with stage `payment_not_accepted` when the payment network refuses
a signed payment (for example for insufficient funds) and with stage `over_spending_ceiling` when the ceiling stopped the call. Set `IGNEOS_ONBOARDING=off` to
receive the server's challenge without the added guidance.

## Diagnostics

All diagnostics print JSON on stdout and never start a payment.

| Command                   | What it does                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--doctor`                | Runs `initialize` and reads every page of `tools/list`. Reports the protocol version, tool count, price range, latency, cache status and whether the payment settings are well formed. Exit code 0 when every check passes, 1 otherwise.                                                                                                                                                  |
| `--list-tools`            | Prints every tool with its exact price, network, paid resource and input schema. The public catalog is cached for five minutes. `--refresh` reads the server again. `--names` prints one line per tool.                                                                                                                                                                                   |
| `--check-wallet`          | Reports whether `IGNEOS_PAYER_KEY` is set (never its value), whether `IGNEOS_MAX_PRICE_USDC` is valid, and the setup steps. If `IGNEOS_PAYER_ADDRESS` holds the wallet's public address, it also reads that address's USDC balance on Base with one read-only call to `https://mainnet.base.org` and reports how many calls it covers. Without the address no balance is read or claimed. |
| `--print-config <client>` | Prints the configuration block for one client.                                                                                                                                                                                                                                                                                                                                            |
| `--help`, `--version`     | Usage and version.                                                                                                                                                                                                                                                                                                                                                                        |

Exit codes: 0 success, 1 a check or request failed, 2 the command line was not understood.

A healthy `--doctor` looks like this (checked against the live service on 2026-12-03):

```json
{
  "ok": true,
  "version": "0.1.0",
  "endpoint": "https://igneos.systems/mcp.php",
  "protocolVersion": "2025-11-25",
  "server": { "name": "igneos-x402", "title": "Igneos Systems x402 data tools", "version": "1" },
  "toolCount": 131,
  "prices": { "minUSDC": "0.002", "maxUSDC": "0.1", "priced": 131 },
  "paidProbe": false
}
```

The tool count and prices change as the catalog changes; the live service is the reference.

## Deno permissions

| Flag                                                                   | Needed for                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--allow-net=igneos.systems`                                           | Every request. The transport contacts no other host while serving MCP.                                                                                                                                                             |
| `--allow-env=IGNEOS_PAYER_KEY,IGNEOS_MAX_PRICE_USDC,IGNEOS_ONBOARDING` | The settings used while serving MCP.                                                                                                                                                                                               |
| `--allow-env` (all), `--allow-read`, `--allow-write`                   | Diagnostics only: finding and using the cache folder (`$XDG_CACHE_HOME/igneos-mcp` or `~/.cache/igneos-mcp`; `%LOCALAPPDATA%\igneos-mcp\Cache` on Windows). Without them the diagnostics still work and read the server each time. |
| `--allow-net=igneos.systems,mainnet.base.org`                          | `--check-wallet` with `IGNEOS_PAYER_ADDRESS`.                                                                                                                                                                                      |

If network access is missing, requests fail with a clear message and nothing is sent.

## Settings

| Variable                | Meaning                                                                                                                                                                       |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `IGNEOS_MAX_PRICE_USDC` | Most USDC you allow for one call, for example `0.05`. A signed call above it is not sent. Unset means no ceiling is enforced by the transport.                                |
| `IGNEOS_PAYER_ADDRESS`  | Optional public wallet address for the `--check-wallet` balance read. Never put a private key here; anything that is not a 20-byte address is rejected and not sent anywhere. |
| `IGNEOS_PAYER_KEY`      | Used by your x402 signing client, not by this transport. Only its presence is checked.                                                                                        |
| `IGNEOS_ONBOARDING`     | `off` passes payment challenges through without the added guidance.                                                                                                           |

## Behaviour

- **Framing.** Newline-delimited JSON-RPC 2.0 on stdin and stdout, UTF-8, one message per line. Batches are refused. stdout carries protocol messages only;
  diagnostics go to stderr. Malformed input is answered locally with a JSON-RPC error and is never sent to the server.
- **Unchanged forwarding.** Request bodies reach the server byte for byte. Responses, tool schemas, prices, payment challenges and receipts are returned as the
  server sent them.
- **Session lifecycle.** `initialize` is sent without a session. If the server issues an `Mcp-Session-Id`, it and the negotiated `MCP-Protocol-Version` are sent
  with every later request. If the server expires the session (HTTP 404), the transport starts a new session with the client's own `initialize` and repeats the
  unsigned request once; a signed call is never repeated. The session is ended with `DELETE` when stdin closes.
- **Retries.** Only `initialize`, `ping`, `tools/list`, `resources/list`, `resources/templates/list` and `prompts/list` are retried: up to three attempts on
  HTTP 408, 425, 429, 500, 502, 503 and 504 or a connection failure, with exponential backoff, jitter and `Retry-After`, never longer than four seconds between
  attempts. Tool calls are not retried.
- **Responses.** `application/json` and `text/event-stream` replies are supported. Server messages that arrive on a stream before the reply are delivered first.
- **Limits.** Requests up to 1 MiB, responses up to 8 MiB, 30 seconds for unsigned requests, 90 seconds for a signed call, four tool calls in flight at once.
- **Not included.** No signing, no wallet handling, no standalone server-to-client stream and no cancellation of a request that is already in flight.

## Use it from code

```ts
import { discover, makeBridge, summarizeTools } from "jsr:@igneos/mcp";

const catalog = await discover();
console.log(catalog.tools.length, "tools");
for (const tool of summarizeTools(catalog.tools).slice(0, 3)) console.log(tool.name, tool.priceUSDC, "USDC");

const bridge = makeBridge();
const reply = await bridge.handle('{"jsonrpc":"2.0","id":1,"method":"ping"}');
await bridge.close();
```

## Develop

```sh
deno fmt --check && deno lint && deno check mod.ts cli.ts
deno test --allow-read --allow-write --allow-env   # offline; no network permission is granted
node --test "tests/*.test.ts"                      # the same tests on Node.js
deno publish --dry-run
```

Products, prices and support: <https://igneos.systems> · principal@igneos.systems
