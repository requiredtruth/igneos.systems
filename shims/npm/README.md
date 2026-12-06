# Igneos MCP (Node.js)

Local stdio MCP server for the paid [Igneos Systems](https://igneos.systems) catalog: market data, blockchain analytics, wallet risk, domain intelligence and utility tools, each priced per call in USDC (from $0.002). It forwards to the fixed remote service at `https://igneos.systems/mcp.php` and can pay for calls from a dedicated wallet on your machine, inside limits you set. Node.js 22 or newer, no dependencies.

The package is not on the npm registry yet; `npx` runs it straight from this GitHub repository. See [package release status](../../SHIMS.md).

## Set up

```sh
npx -y github:requiredtruth/igneos.systems --doctor       # checks connectivity and reports tool count and price range; never buys
npx -y github:requiredtruth/igneos.systems --quote crypto_hash_hmac '{"input":"hello","algorithms":"sha256,keccak256"}' # live quote only; never signs
npx -y github:requiredtruth/igneos.systems --wallet-new   # creates a dedicated payer wallet here and prints its address
```

Send a small amount of native USDC on Base to the printed address (one dollar covers up to 500 calls at the lowest price). No ETH is needed: payments are signed authorizations and the service pays the network fee. Then:

```sh
npx -y github:requiredtruth/igneos.systems --check-wallet # address, network, limits and balance lookup status; never buys
npx -y github:requiredtruth/igneos.systems --buy crypto_hash_hmac '{"input":"hello","algorithms":"sha256,keccak256"}'
```

If `balanceVerified` is false, the command did not verify the USDC balance.

`--buy` makes one paid call (0.002 USDC for this tool) and prints the payment, the settlement receipt and the result.

See the [first paid call guide](../../FIRST-PAID-CALL.md) to check the quote and expected result before funding a wallet.

If an unsigned `--quote` fails with a transport error, try the [direct unsigned HTTP quote](../../FIRST-PAID-CALL.md#1-check-the-quote-without-spending). Do not use a fallback to repeat a signed call; reconcile the original payment first.

No terminal is needed if you would rather let your agent do it. The server adds two local tools that cost nothing and never run a product: `igneos_wallet_create` makes the wallet and returns its public address, and `igneos_wallet` shows the address, limits, balance and what the session has spent. Ask your agent to "set up the Igneos wallet", send USDC to the address it shows, and paid tools work as soon as the USDC arrives. No restart is needed.

From a clone the same commands are `node shims/npm/bin/igneos-mcp.mjs <option>`.

## Add it to your agent

Claude Desktop, Cursor, Windsurf, Cline and Roo Code accept this block in their MCP settings file:

```json
{
  "mcpServers": {
    "igneos": {
      "command": "npx",
      "args": ["-y", "github:requiredtruth/igneos.systems"],
      "env": { "IGNEOS_MAX_PRICE_USDC": "0.05", "IGNEOS_SESSION_BUDGET_USDC": "0.50" }
    }
  }
}
```

The `env` block is optional and shows the default limits. Claude Code: `claude mcp add igneos -- npx -y github:requiredtruth/igneos.systems`, or install the plugin with `/plugin install igneos --marketplace requiredtruth/igneos.systems`. Continue and Zed formats are in [../CLIENTS.md](../CLIENTS.md). To pin a version, add a commit after `#`, for example `github:requiredtruth/igneos.systems#<commit>`.

## How paying works

1. Your agent calls a tool. The service answers with an exact quote: price, network and recipient.
2. If a payer wallet exists on this machine, the server checks the quote against your limits, signs a USDC authorization for exactly that amount and recipient (valid for about a minute) and sends the call once more with it attached.
3. The result comes back with the settlement receipt in `result._meta["x402/payment-response"]` and a summary in `result._meta["igneos/payment"]`: amount, network, transaction and what the session has spent so far.

The server refuses to sign unless the quote is for an `https://igneos.systems/` product, in native USDC on your chosen network, at or under your per-call ceiling and inside your session budget. A refusal returns the quote with the reason and sends no signed payment. The initial unsigned request still reached Igneos to obtain the quote.

A signed call is never repeated. If the connection drops after the payment was sent, the result is reported as `unknown`, the amount stays counted against the session budget, and the entry in `payments.jsonl` holds the nonce to reconcile with support.

If the result is unknown, do not run `--buy` again or restart just to reset the budget. Keep the pending `payments.jsonl` entry. If you cannot confirm what happened, contact principal@igneos.systems with the product, approximate UTC time, amount, network and authorization nonce. Do not send the key or signed payment.

If the gateway explicitly reports `insufficient_funds`, see [how to check the paying wallet and network before retrying](../../FIRST-PAID-CALL.md#if-a-payment-is-refused-for-insufficient-funds).

| Setting | Default | Meaning |
|---|---|---|
| `IGNEOS_MAX_PRICE_USDC` | `0.05` | Highest price the server will pay for one call |
| `IGNEOS_SESSION_BUDGET_USDC` | `0.50` | Total the server may spend per run; restart to reset |
| `IGNEOS_NETWORK` | `base` | `base` or `polygon` (native USDC on either) |
| `IGNEOS_TOOLS` | all | List only some families, for example `base,solana,domain` |
| `IGNEOS_AUTOPAY` | on when a wallet exists | `off` returns quotes only and never signs |
| `IGNEOS_PAYER_KEY_FILE` | `~/.config/igneos-mcp/payer.key` | Where the payer key is read from |
| `IGNEOS_CONFIG_DIR` | `~/.config/igneos-mcp` | Holds the key file and the `payments.jsonl` record |

## Your key

`--wallet-new` and the `igneos_wallet_create` tool write the key to a file only your user can read. Neither returns the key, and an existing wallet is never replaced. It is used to sign on this machine and is never sent to Igneos, to the agent or anywhere else; it never appears in tool results, logs or the payment record. Use a dedicated wallet holding only what you are willing to spend, not a wallet you use for anything else. Back up the key file if the balance matters to you: nobody can recover it for you.

Without a payer wallet nothing changes for clients that sign themselves: the server returns quotes, and forwards a payment your own client places in `params._meta["x402/payment"]`, subject to `IGNEOS_MAX_PRICE_USDC` if you set it.

## Verification status

Checked on 2026-12-05 against the live service:

- Signatures match an independent implementation whose payments settle on Base and Polygon mainnet (fixed vectors in `test/signer.test.mjs`).
- A payment signed by this server from an empty wallet is refused by the live service for `insufficient_funds`; the same payment with one signature byte changed is refused for an invalid signature. The signature is therefore accepted and only the balance was missing.
- A funded call settled end to end through this server has not been recorded yet. Until it is, treat your first `--buy` as the test and start with a small balance.

## Other commands

```sh
npx -y github:requiredtruth/igneos.systems --list-tools --refresh   # every tool with its price
npx -y github:requiredtruth/igneos.systems --help
npm test                                                            # in shims/npm of a clone: offline tests, no network
```

Discovery data is cached locally for five minutes. The transport supports JSON responses, session headers and bounded messages; it has no SSE stream support. Paid notifications without a JSON-RPC ID are not forwarded. An expired session requires reinitialization.

Support: principal@igneos.systems. Leave wallet keys and payment signatures out of any message.
