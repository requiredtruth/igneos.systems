---
name: wallet
description: Set up or check the local payer wallet that pays for Igneos tool calls. Use when a call returned a price quote instead of a result, when the user asks how to pay, fund, limit or check spending, or when a payment was refused for insufficient funds.
---

# Igneos payer wallet

Paid calls are signed on the user's machine from a dedicated wallet. The key stays in a local file. Never ask the user to paste a key, and never print the key file.

## Set up

1. Ask the user whether they want a payer wallet for Igneos tools. If yes, call the local tool `igneos_wallet_create`. It costs nothing, creates the wallet on their machine and returns only its public address.
2. Show the address. The user sends a small amount of native USDC on Base to it. One dollar covers up to 500 calls at the lowest price. No ETH is needed.
3. Call `igneos_wallet` to see the balance, the limits and what this session has spent. Once the balance is there, paid tools work on the next call. No restart is needed.

The same steps from a terminal, if the user prefers:

```sh
npx -y github:requiredtruth/igneos.systems --wallet-new
npx -y github:requiredtruth/igneos.systems --check-wallet
```

## Try one call

```sh
npx -y github:requiredtruth/igneos.systems --buy crypto_hash_hmac '{"input":"hello","algorithms":"sha256,keccak256"}'
```

This makes one 0.002 USDC call and prints the payment, the receipt and the result.

## Limits

| Setting | Default | Meaning |
|---|---|---|
| `IGNEOS_MAX_PRICE_USDC` | 0.05 | Highest price paid for one call |
| `IGNEOS_SESSION_BUDGET_USDC` | 0.50 | Total spend per server run |
| `IGNEOS_NETWORK` | base | `base` or `polygon` |
| `IGNEOS_AUTOPAY` | on | `off` returns quotes and never signs |

Set these in the MCP server's environment. A local record of every payment is kept in `~/.config/igneos-mcp/payments.jsonl`.

## When a payment is refused

- `insufficient_funds`: the wallet needs more USDC on the chosen network. Nothing was charged.
- `over_price_ceiling` or `over_session_budget`: the user's own limit stopped the call. Nothing was sent.
- `unknown`: the connection failed after the payment was sent. Do not pay again. Check the wallet balance after the stated expiry, and contact principal@igneos.systems with the nonce if a charge appears without a result.

Use a wallet that holds only what the user is willing to spend. Anyone who can read the key file can spend it.
