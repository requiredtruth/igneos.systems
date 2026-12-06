---
name: tools
description: Choose and call an Igneos paid data tool. Use when the task needs live on-chain data for Base, EVM chains or Solana (token liquidity, price impact, wallet risk, balances, allowances, gas, transfers), reference prices and U.S. Treasury or SEC figures, exact financial math, domain and email checks, U.S. weather and airport conditions, or exact conversions and validation, and a call costing a fraction of a cent in USDC is acceptable.
---

# Igneos paid data tools

The `igneos` MCP server lists more than 180 tools. Each one is a fixed-price call, paid in USDC through x402. Prices run from 0.002 to 0.1 USDC; most are 0.005 or less. Listing tools and reading their schemas is free.

## Pick a tool

Tool names start with their family. Search the tool list by prefix:

| Prefix | What it covers |
|---|---|
| `base_`, `evm_`, `defi_`, `perp_` | Base and EVM tokens, pools, wallets, allowances, gas, transfers, treasury state |
| `solana_` | Solana mints, token accounts, wallet activity, fees |
| `market_`, `finance_`, `commerce_`, `paper_` | Reference prices, U.S. Treasury and SEC figures, exact financial and business math, paper trading |
| `domain_`, `email_`, `security_`, `infra_` | Domain and mail posture, delivery triage, permission and network checks |
| `weather_`, `travel_`, `maps_` | U.S. weather forecasts and alerts, airport weather, distances, geofences, earthquakes |
| `agent_` | Budgets, retries, queues, traces and workflow checks for agents |
| `crypto_`, `convert_`, `data_`, `validate_`, `util_` | Hashing and ABI coding, unit and format conversion, data cleaning, schema and pattern checks |

Read the tool's description and input schema before calling. The description states the price.

## Call it

1. Call the tool with its arguments. Do not add payment fields.
2. If a payer wallet is set up on this machine, the server pays the quoted price and returns the result. `result._meta["igneos/payment"]` shows the amount, the transaction and what this session has spent.
3. If no wallet is set up, the result is a price quote marked as an error, with setup steps in `result._meta["igneos/onboarding"]`. Tell the user the price and offer to set the wallet up with the `wallet` skill (`igneos_wallet_create`). Do not retry in a loop.

`igneos_wallet` and `igneos_wallet_create` are local and cost nothing. Every other tool is a paid product.

## Spending rules

- Tell the user the price before the first paid call in a conversation, and before any call above 0.01 USDC.
- The server refuses calls above the per-call ceiling (default 0.05 USDC) or past the session budget (default 0.50 USDC). When that happens, report the reason; the user can raise `IGNEOS_MAX_PRICE_USDC` or `IGNEOS_SESSION_BUDGET_USDC` if they choose.
- A payment is sent once. If the result says the outcome is `unknown`, do not call again; tell the user and give them the nonce from the result.
- Do not buy the same answer twice. Reuse a result you already have in this conversation.
- Results are informational. They are not financial, legal or safety advice.
