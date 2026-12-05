# Igneos Systems — paid agent skills

Pay-per-call market data, blockchain analytics, wallet risk, treasury monitoring, domain intelligence and utility tools. Discover 159 paid products across 37 categories, with prices and request examples in each skill.

## Get started

Add the tools to any MCP client (Claude Desktop, Claude Code, Cursor, Windsurf, Cline and others). Needs Node.js 22 or newer; nothing to clone:

```json
{ "mcpServers": { "igneos": { "command": "npx", "args": ["-y", "github:requiredtruth/igneos.systems"] } } }
```

Claude Code plugin, with the tools and two short guides:

```text
/plugin install igneos --marketplace requiredtruth/igneos.systems
```

Gemini CLI (quote-only by default; [setup and payment options](GEMINI.md)):

```bash
gemini extensions install https://github.com/requiredtruth/igneos.systems
```

Agent skills, one per product:

```bash
npx skills add requiredtruth/igneos.systems
```

Listing tools and prices is free. To let the server pay for calls, create a dedicated wallet with `npx -y github:requiredtruth/igneos.systems --wallet-new`, send it a little native USDC on Base, and it pays each quoted price inside a per-call ceiling and a session budget you control ([how paying works](shims/npm/README.md#how-paying-works)).

- [Live service](https://igneos.systems)
- [MCP endpoint](https://igneos.systems/mcp.php) (Streamable HTTP)
- [x402 catalog](https://igneos.systems/x402.json)
- [OpenAPI](https://igneos.systems/openapi.json)
- [Agent skill index](agent-skills-index.json)
- [Make your first paid call](FIRST-PAID-CALL.md)

Each API execution is paid in USDC via x402. Use the current payment-required response to select a supported network, price and recipient. A wallet with a configured spending limit is required. The skill documents themselves are free to read.


## MCP client setup

Connect a remote Streamable HTTP MCP client to `https://igneos.systems/mcp.php`, or follow the [client setup instructions](shims/CLIENTS.md) and [local stdio shim guide](shims/README.md). Discovery (`initialize` and `tools/list`) is available without payment; tool execution requires x402 payment in USDC. The [Node.js transport](shims/npm/README.md) pays for calls from a dedicated wallet on your machine, inside spending limits you set; with any other client, use the returned payment requirements to authorize each paid call.

See the [MCP client package status](SHIMS.md) for source builds and registry release availability.

## Product categories

Agent · Aws · Base · Commerce · Convert · Crypto · Data · Defi · Developer · Dns · Documents · Domain · Email · Ethereum · Evm · Finance · Health · Infra · Insurance · Jobs · Maps · Market · Media · Paper Trading · Perp · Realestate · Research · Security · Seo · Social · Solana · Sports · Travel · Util · Validate · Weather · X402

## Product skills

- [igneos-base-token-liquidity](skills/igneos-base-token-liquidity/SKILL.md) — Base token pre-swap check: pools vs USDC/WETH, USD liquidity, slippage at $100/$1k/$10k, proxy/owner. Costs 0.005 USDC per call via x402.
- [igneos-base-price-impact](skills/igneos-base-price-impact/SKILL.md) — Base token/USDC trade-size price impact, output and buy depth; finalized block. Not advice. Costs 0.005 USDC per call via x402.
- [igneos-base-liquidity-risk](skills/igneos-base-liquidity-risk/SKILL.md) — Base token price impact, 24h/7d liquidity flow, proxy flags. Costs 0.02 USDC per call via x402.
- [igneos-base-token-security](skills/igneos-base-token-security/SKILL.md) — Base pre-trade token security verdict SAFE/CAUTION/AVOID: bytecode, mint/pause/blacklist/owner selectors, buy/sell transfer-tax simulation, pool depth and exact exit slippage for your size. Costs 0.02 USDC per call via x402.
- [igneos-base-wallet-risk](skills/igneos-base-wallet-risk/SKILL.md) — Base wallet risk & holdings snapshot: ETH + major token balances in USD, tx count, account age, recent DEX router use and a deterministic 0-100 counterparty risk score. Costs 0.02 USDC per call via x402.
- [igneos-domain-security-audit](skills/igneos-domain-security-audit/SKILL.md) — Domain security posture audit: A/AAAA/MX/TXT/CAA DNS, SPF+DMARC email grade, RDAP registration age/expiry and an A-F grade. Costs 0.01 USDC per call via x402.
- [igneos-domain-batch-risk](skills/igneos-domain-batch-risk/SKILL.md) — Batch domain risk sweep for up to 20 domains: SPF/DMARC anti-spoofing posture, RDAP domain age/expiry and A-F grade per domain plus a summary, in one call. Costs 0.04 USDC per call via x402.
- [igneos-perp-funding-divergence](skills/igneos-perp-funding-divergence/SKILL.md) — On-chain perp funding/OI divergence: Hyperliquid L1 + Synthetix v3 Base funding 1h/8h/annual, OI USD, long/short skew, cross-venue spread, carry and crowding bias. Costs 0.05 USDC per call via x402.
- [igneos-base-dex-spread](skills/igneos-base-dex-spread/SKILL.md) — Base cross-DEX spread + arbitrage net of pool fees (Uniswap v3, PancakeSwap v3, Aerodrome, Uniswap v2). Costs 0.03 USDC per call via x402.
- [igneos-base-upgrade-watch](skills/igneos-base-upgrade-watch/SKILL.md) — Base proxy upgrade watch: proxy type, implementation, admin and 1/7/30-day upgrade history. Costs 0.03 USDC per call via x402.
- [igneos-base-gas-priority](skills/igneos-base-gas-priority/SKILL.md) — Base L2 fee market: next-block base fee, p25/p50/p90 tips, L1 data fee and USD cost of a transfer and a swap. Costs 0.002 USDC per call via x402.
- [igneos-base-tx-preflight](skills/igneos-base-tx-preflight/SKILL.md) — Base transaction preflight: simulated success or decoded revert reason, gas estimate and cost, sender balance check, all at one block. Costs 0.005 USDC per call via x402.
- [igneos-base-wallet-nonce](skills/igneos-base-wallet-nonce/SKILL.md) — Base wallet nonce check: confirmed vs pending nonce, pending gap, ETH balance and how many transfers the balance covers at the current L2 gas price. Costs 0.002 USDC per call via x402.
- [igneos-convert-encoding](skills/igneos-convert-encoding/SKILL.md) — Convert text or bytes between UTF-8, hex, Base64, Base64URL, Base58, URL-encoding, HTML entities and IDNA punycode, with byte and character counts. Local computation only. Costs 0.002 USDC per call via x402.
- [igneos-crypto-hash-hmac](skills/igneos-crypto-hash-hmac/SKILL.md) — SHA-256, SHA-512, SHA3-256, Keccak-256, BLAKE2b-256 (and RIPEMD-160 where available) digests, HMAC, and an OpenZeppelin-style Merkle root with an inclusion proof. Costs 0.002 USDC per call via x402.
- [igneos-crypto-uuid-id-gen](skills/igneos-crypto-uuid-id-gen/SKILL.md) — Batches of up to 100 UUIDv4, time-ordered UUIDv7, ULID or NanoID values from a CSPRNG, or the timestamp inside a UUIDv7/ULID. Costs 0.002 USDC per call via x402.
- [igneos-convert-units-currency-math](skills/igneos-convert-units-currency-math/SKILL.md) — Exact decimal conversion (no float rounding) between wei/gwei/ether, lamports/SOL, token atomic units for any decimals, and basis points/percent/fraction. Costs 0.002 USDC per call via x402.
- [igneos-convert-datetime-normalize](skills/igneos-convert-datetime-normalize/SKILL.md) — Parse Unix s/ms/us/ns, ISO-8601 or RFC-2822 times to UTC, convert to IANA zones, ISO week and the calendar and business-day delta to a second time. Costs 0.002 USDC per call via x402.
- [igneos-util-regex-cron-check](skills/igneos-util-regex-cron-check/SKILL.md) — Static ReDoS check of a regex (nested quantifiers, overlapping repeated alternation; never executed) and 5-field cron validation with the next N UTC run times. Costs 0.002 USDC per call via x402.
- [igneos-crypto-evm-abi-codec](skills/igneos-crypto-evm-abi-codec/SKILL.md) — Solidity function selector and event topic0 from a signature, plus calldata encoding and decoding for address, bool, intN/uintN, bytesN, bytes, string and T[]. Costs 0.002 USDC per call via x402.
- [igneos-validate-text-diff-similarity](skills/igneos-validate-text-diff-similarity/SKILL.md) — Unified line or word diff plus Levenshtein distance, Jaro-Winkler, Jaccard bigram and word, cosine term-frequency and SequenceMatcher similarity for two strings up to 1000 characters. Costs 0.002 USDC per call via x402.
- [igneos-util-json-schema-validate](skills/igneos-util-json-schema-validate/SKILL.md) — Validate a JSON value against a JSON Schema (2020-12/Draft-07 core keywords, local $ref) with JSON-pointer error paths and type-coercion hints. Nothing is fetched. Costs 0.002 USDC per call via x402.
- [igneos-evm-fee-budget](skills/igneos-evm-fee-budget/SKILL.md) — Calculate EIP-1559 gas cost, maximum fee exposure and balance shortfall from supplied fee inputs. Costs 0.002 USDC per call via x402.
- [igneos-defi-swap-guard](skills/igneos-defi-swap-guard/SKILL.md) — Calculate an exact minimum output or maximum input with basis-point tolerance and integer rounding. Costs 0.002 USDC per call via x402.
- [igneos-defi-amm-quote](skills/igneos-defi-amm-quote/SKILL.md) — Calculate exact-input or exact-output constant-product AMM quotes and post-swap reserves from supplied pool balances. Costs 0.002 USDC per call via x402.
- [igneos-defi-lp-withdraw](skills/igneos-defi-lp-withdraw/SKILL.md) — Calculate proportional pool withdrawals and remaining LP supply from balances and share count. Costs 0.002 USDC per call via x402.
- [igneos-crypto-atomic-split](skills/igneos-crypto-atomic-split/SKILL.md) — Split integer token amounts by up to 20 weights with deterministic remainder allocation and exact total preservation. Costs 0.002 USDC per call via x402.
- [igneos-base-pre-trade-bundle](skills/igneos-base-pre-trade-bundle/SKILL.md) — Base pre-trade bundle: token security verdict, liquidity and slippage at $100/$1k/$10k, price impact at your size and gas cost in one call; returns safeToSwap, verdict and riskScore. Costs 0.08 USDC per call via x402.
- [igneos-base-arb-execution-bundle](skills/igneos-base-arb-execution-bundle/SKILL.md) — Base arbitrage execution bundle: cross-DEX spread and round-trip net, perp funding divergence and gas cost in one call; returns verdict EXECUTABLE/MARGINAL/NO_EDGE and riskScore. Costs 0.08 USDC per call via x402.
- [igneos-base-wallet-due-diligence](skills/igneos-base-wallet-due-diligence/SKILL.md) — Base wallet due diligence: wallet risk score, holdings, account age, DEX history, nonce and gas budget in one call; returns verdict LOW/MEDIUM/HIGH and riskScore. Costs 0.03 USDC per call via x402.
- [igneos-solana-priority-fees](skills/igneos-solana-priority-fees/SKILL.md) — Recent Solana priority fee distribution with p50, p75 and p90 micro-lamports per compute unit, using recent slot samples. Costs 0.003 USDC per call via x402.
- [igneos-solana-mint-audit](skills/igneos-solana-mint-audit/SKILL.md) — Inspect a Solana SPL mint: supply, decimals, mint and freeze authority status, token program and Token-2022 extension names. Costs 0.005 USDC per call via x402.
- [igneos-solana-fee-budget](skills/igneos-solana-fee-budget/SKILL.md) — Estimate Solana transaction fees in lamports and SOL from compute units, priority rate and a 5000-lamport base fee per signature. Costs 0.002 USDC per call via x402.
- [igneos-agent-spend-budget](skills/igneos-agent-spend-budget/SKILL.md) — Calculate fixed-price paid API call costs, remaining USDC budget, maximum affordable calls and budget fit. Costs 0.002 USDC per call via x402.
- [igneos-aws-workload-budget](skills/igneos-aws-workload-budget/SKILL.md) — Estimate agent workload model token costs and separate paid tool USDC costs from caller-supplied rates and volumes. Costs 0.002 USDC per call via x402.
- [igneos-evm-network-status](skills/igneos-evm-network-status/SKILL.md) — Base finalized head, block age, chain ID and gas usage. Costs 0.002 USDC per call via x402.
- [igneos-evm-block-summary](skills/igneos-evm-block-summary/SKILL.md) — Base block summary with gas, timestamp, base fee and transaction count. Costs 0.002 USDC per call via x402.
- [igneos-evm-token-supply](skills/igneos-evm-token-supply/SKILL.md) — ERC-20 total supply and decimals at a finalized Base block. Costs 0.003 USDC per call via x402.
- [igneos-evm-contract-read](skills/igneos-evm-contract-read/SKILL.md) — Bounded read-only EVM contract call on Base at a finalized block. Costs 0.003 USDC per call via x402.
- [igneos-market-reference-prices](skills/igneos-market-reference-prices/SKILL.md) — ETH, BTC and LINK USD reference prices from Ethereum Chainlink feeds with timestamps and age. Costs 0.005 USDC per call via x402.
- [igneos-market-stablecoin-peg](skills/igneos-market-stablecoin-peg/SKILL.md) — USDC, USDT and DAI USD oracle prices and deviation from one dollar, with source age. Costs 0.005 USDC per call via x402.
- [igneos-evm-treasury-state](skills/igneos-evm-treasury-state/SKILL.md) — Base wallet native ETH, native USDC, WETH balances and nonce at one finalized block. Costs 0.005 USDC per call via x402.
- [igneos-evm-token-balances](skills/igneos-evm-token-balances/SKILL.md) — Batch ERC-20 wallet balances and decimals at a common finalized block, up to eight tokens. Costs 0.006 USDC per call via x402.
- [igneos-evm-allowance-matrix](skills/igneos-evm-allowance-matrix/SKILL.md) — Read ERC-20 allowance exposure for up to eight spenders; includes unlimited approval flags. Costs 0.008 USDC per call via x402.
- [igneos-evm-contract-fingerprint](skills/igneos-evm-contract-fingerprint/SKILL.md) — Contract bytecode size and Keccak fingerprint, with EIP-1967 implementation and admin slot values. Costs 0.005 USDC per call via x402.
- [igneos-evm-state-batch-4](skills/igneos-evm-state-batch-4/SKILL.md) — Up to four Base account balance, nonce, token balance or contract-read operations at a common block. Costs 0.005 USDC per call via x402.
- [igneos-market-oracle-price-change](skills/igneos-market-oracle-price-change/SKILL.md) — Current and prior Chainlink USD observation with change in basis points and both timestamps. Costs 0.005 USDC per call via x402.
- [igneos-market-treasury-valuation](skills/igneos-market-treasury-valuation/SKILL.md) — Base ETH, WETH and USDC wallet balances valued using Ethereum USD oracle observations. Costs 0.01 USDC per call via x402.
- [igneos-solana-treasury-state](skills/igneos-solana-treasury-state/SKILL.md) — Finalized native SOL and native USDC holdings for a Solana wallet, with individual RPC context slots. Costs 0.005 USDC per call via x402.
- [igneos-solana-token-portfolio](skills/igneos-solana-token-portfolio/SKILL.md) — Finalized SPL and Token-2022 account balances for a Solana wallet, up to 100 accounts. Costs 0.01 USDC per call via x402.
- [igneos-solana-wallet-activity](skills/igneos-solana-wallet-activity/SKILL.md) — Recent finalized Solana signatures, slot, time and transaction error status for an address. Costs 0.008 USDC per call via x402.
- [igneos-commerce-inventory-reorder](skills/igneos-commerce-inventory-reorder/SKILL.md) — Calculate inventory reorder quantities for purchasing decisions. Costs 0.003 USDC per call via x402.
- [igneos-commerce-contribution-margin](skills/igneos-commerce-contribution-margin/SKILL.md) — Calculate contribution margin for product and pricing analysis. Costs 0.002 USDC per call via x402.
- [igneos-maps-coordinate-distance](skills/igneos-maps-coordinate-distance/SKILL.md) — Calculate the distance between geographic coordinates. Costs 0.002 USDC per call via x402.
- [igneos-realestate-rental-cashflow](skills/igneos-realestate-rental-cashflow/SKILL.md) — Calculate rental property cash flow from supplied figures. Costs 0.003 USDC per call via x402.
- [igneos-insurance-claim-cost](skills/igneos-insurance-claim-cost/SKILL.md) — Estimate insurance claim costs from supplied figures. Costs 0.002 USDC per call via x402.

- [igneos-email-smtp-delivery-status](skills/igneos-email-smtp-delivery-status/SKILL.md) — Use this skill when classifying an observed SMTP delivery response and deciding whether a failed email can be retried. Costs 0.003 USDC per call via x402.
- [igneos-email-strict-auth-alignment](skills/igneos-email-strict-auth-alignment/SKILL.md) — Use this skill when checking strict SPF and DKIM domain alignment from observed authentication results. Costs 0.005 USDC per call via x402.

## Additional paid product skills

- [igneos-evm-transaction-detail](skills/igneos-evm-transaction-detail/SKILL.md) — Base transaction sender, receiver, value, nonce, block and gas parameters. Costs 0.003 USDC per call via x402.
- [igneos-evm-transaction-receipt](skills/igneos-evm-transaction-receipt/SKILL.md) — Base transaction status, gas used, execution fee and event count. Costs 0.003 USDC per call via x402.
- [igneos-evm-usdc-settlement](skills/igneos-evm-usdc-settlement/SKILL.md) — Verify whether a finalized Base transaction contains native USDC transfers to the specified recipient. Costs 0.005 USDC per call via x402.
- [igneos-health-population-rate](skills/igneos-health-population-rate/SKILL.md) — Descriptive rate and percentage from supplied aggregate population event counts. Costs 0.002 USDC per call via x402.
- [igneos-jobs-compensation-budget](skills/igneos-jobs-compensation-budget/SKILL.md) — Compensation budget from hourly wage, paid hours, weeks and employer cost assumptions. Costs 0.002 USDC per call via x402.
- [igneos-media-resize-layout](skills/igneos-media-resize-layout/SKILL.md) — Image or video resize layout: proportional fit and fill dimensions and source aspect ratio. Costs 0.002 USDC per call via x402.
- [igneos-seo-metadata-audit](skills/igneos-seo-metadata-audit/SKILL.md) — Supplied page title and description character counts, word count and length flags. Costs 0.002 USDC per call via x402.
- [igneos-social-campaign-metrics](skills/igneos-social-campaign-metrics/SKILL.md) — Campaign performance from aggregate counts: click, engagement and conversion rates and cost per conversion. Costs 0.002 USDC per call via x402.
- [igneos-sports-team-points](skills/igneos-sports-team-points/SKILL.md) — Team points, games played, goal difference and points per game from supplied results and scoring rules. Costs 0.002 USDC per call via x402.
- [igneos-travel-group-trip-budget](skills/igneos-travel-group-trip-budget/SKILL.md) — Group trip costs from supplied transport, lodging, meal and other expenses; total and per traveler. Costs 0.002 USDC per call via x402.
- [igneos-research-sample-statistics](skills/igneos-research-sample-statistics/SKILL.md) — Research statistics for up to 64 supplied observations: mean, median, sample standard deviation, minimum and maximum. Costs 0.002 USDC per call via x402.

## Recent finance, research and weather skills

- [igneos-commerce-api-unit-economics](skills/igneos-commerce-api-unit-economics/SKILL.md) — estimate contribution per API call and calculate the monthly break-even volume from your own prices and costs. Costs 0.005 USDC per call via x402.
- [igneos-finance-budget-variance](skills/igneos-finance-budget-variance/SKILL.md) — compare actual spending with an assigned budget and measure the variance. Costs 0.003 USDC per call via x402.
- [igneos-finance-cash-runway](skills/igneos-finance-cash-runway/SKILL.md) — estimate cash burn and runway from available cash, monthly income and monthly costs. Costs 0.005 USDC per call via x402.
- [igneos-finance-us-public-debt-change](skills/igneos-finance-us-public-debt-change/SKILL.md) — retrieve the latest published US Treasury debt totals and their change since the preceding reported date. Costs 0.005 USDC per call via x402.
- [igneos-research-sec-ticker-cik](skills/igneos-research-sec-ticker-cik/SKILL.md) — resolve a US ticker into its SEC company identifier and issuer name. Costs 0.005 USDC per call via x402.
- [igneos-travel-airport-weather-observation](skills/igneos-travel-airport-weather-observation/SKILL.md) — retrieve the latest available official METAR observation for a four-letter ICAO airport code. Costs 0.005 USDC per call via x402.
- [igneos-weather-state-active-alerts](skills/igneos-weather-state-active-alerts/SKILL.md) — retrieve active official US weather alerts for a specified state. Costs 0.005 USDC per call via x402.

- [igneos-finance-sec-recent-filings](skills/igneos-finance-sec-recent-filings/SKILL.md) — check recent SEC EDGAR filings by company CIK and optional form type. Costs 0.01 USDC per call via x402.

- [igneos-maps-nearby-earthquake-events](skills/igneos-maps-nearby-earthquake-events/SKILL.md) — find past-day USGS earthquake events near a coordinate and magnitude threshold. Costs 0.005 USDC per call via x402.

- [igneos-weather-grid-forecast](skills/igneos-weather-grid-forecast/SKILL.md) — retrieve upcoming National Weather Service forecasts for a supplied NWS grid. Costs 0.005 USDC per call via x402.
- [igneos-commerce-invoice-total](skills/igneos-commerce-invoice-total/SKILL.md) — Calculate invoice totals using supplied discount, tax rate and shipping. Costs 0.003 USDC per call via x402.
- [igneos-finance-fx-conversion-cost](skills/igneos-finance-fx-conversion-cost/SKILL.md) — Calculate net currency conversion from a supplied exchange rate and fee. Costs 0.003 USDC per call via x402.
- [igneos-finance-loan-amortization](skills/igneos-finance-loan-amortization/SKILL.md) — Calculate monthly loan payment and total interest from supplied loan terms. Costs 0.005 USDC per call via x402.
- [igneos-convert-html-to-markdown](skills/igneos-convert-html-to-markdown/SKILL.md) — Convert supplied HTML to basic Markdown and plain text. Costs 0.002 USDC per call via x402.
- [igneos-convert-structured](skills/igneos-convert-structured/SKILL.md) — Convert supplied structured text between supported formats. Costs 0.002 USDC per call via x402.
- [igneos-data-json-patch-diff](skills/igneos-data-json-patch-diff/SKILL.md) — Compare supplied JSON and produce patch operations, merged JSON and sorted target JSON. Costs 0.002 USDC per call via x402.
- [igneos-data-text-chunker](skills/igneos-data-text-chunker/SKILL.md) — Split supplied text into overlapping windows with character and UTF-8 byte offsets. Costs 0.002 USDC per call via x402.
- [igneos-email-delivery-triage-bundle](skills/igneos-email-delivery-triage-bundle/SKILL.md) — Combine observed email authentication alignment, SMTP delivery status and suggested retry or review action. Costs 0.05 USDC per call via x402.
- [igneos-data-csv-profiler](skills/igneos-data-csv-profiler/SKILL.md) — Use this skill when you need to profile supplied CSV or TSV: row duplicates, column types, nulls, distinct values and numeric statistics in statOrder. No raw rows returned. Costs 0.003 USDC per call via x402.
- [igneos-data-entity-pii-redact](skills/igneos-data-entity-pii-redact/SKILL.md) — Use this skill when you need to mask recognized email, IP, UUID, wallet and credential-like patterns in supplied nonsecret text. Heuristic, not comprehensive PII detection. Costs 0.002 USDC per call via x402.
- [igneos-validate-sql-regex-lint](skills/igneos-validate-sql-regex-lint/SKILL.md) — flag lexical SQL mutation and injection patterns and inspect regex structure without execution. Heuristic only; empty regex skips regex analysis. Costs 0.002 USDC per call via x402.
- [igneos-base-batch-token-prices](skills/igneos-base-batch-token-prices/SKILL.md) — Batch Base token spot prices and five-minute time-weighted prices against USDC from a selected Uniswap V3 fee tier. Returns pool liquidity and missing-data states at one finalized block. Costs 0.005 USDC per call via x402.
- [igneos-base-name-resolve](skills/igneos-base-name-resolve/SKILL.md) — Basenames lookup for up to 50 entries per call: .base.eth names to Base addresses and addresses to their primary name, checked both ways, read from Base's on-chain registry at a finalized block. Costs 0.002 USDC per call via x402.
- [igneos-base-pool-tick-snapshot](skills/igneos-base-pool-tick-snapshot/SKILL.md) — Base Uniswap V3 pool tick, square-root price and active liquidity at a finalized block. Costs 0.003 USDC per call via x402.
- [igneos-base-token-metadata-batch](skills/igneos-base-token-metadata-batch/SKILL.md) — Batch Base token name, symbol, decimals, supply and observed interface signals at one finalized block. Missing fields are null; interface signals do not certify token standards. Costs 0.002 USDC per call via x402.
- [igneos-base-large-transfers](skills/igneos-base-large-transfers/SKILL.md) — Largest finalized Base ERC-20 transfers by raw amount. Costs 0.01 USDC per call via x402.
- [igneos-evm-new-v2-pools](skills/igneos-evm-new-v2-pools/SKILL.md) — Recent Base Uniswap V2 factory pair creation events with pool and token addresses. Costs 0.01 USDC per call via x402.
- [igneos-evm-pool-price-depth](skills/igneos-evm-pool-price-depth/SKILL.md) — Verified Base Uniswap V2 pair reserves, decimal-adjusted spot price and fee-adjusted exact-input quote. Costs 0.01 USDC per call via x402.
- [igneos-evm-state-batch-12](skills/igneos-evm-state-batch-12/SKILL.md) — Up to twelve Base account and contract read operations at a common finalized block. Costs 0.012 USDC per call via x402.
- [igneos-evm-state-batch-24](skills/igneos-evm-state-batch-24/SKILL.md) — Up to twenty-four Base account and contract read operations at a common finalized block. Costs 0.024 USDC per call via x402.
- [igneos-evm-token-transfer-window](skills/igneos-evm-token-transfer-window/SKILL.md) — Recent finalized ERC-20 transfer volume, count and largest transfers across a bounded Base block window. Costs 0.01 USDC per call via x402.
- [igneos-evm-wallet-transfer-window](skills/igneos-evm-wallet-transfer-window/SKILL.md) — Recent inbound and outbound token transfer amounts for a Base wallet over a bounded finalized window. Costs 0.01 USDC per call via x402.
- [igneos-commerce-landed-cost](skills/igneos-commerce-landed-cost/SKILL.md) — Use this skill when you need to calculate landed procurement cost using supplied shipping and duty rate. Costs 0.005 USDC per call via x402.
- [igneos-commerce-procurement-cost-bundle](skills/igneos-commerce-procurement-cost-bundle/SKILL.md) — Use this skill when you need to calculate invoice, landed cost and budget variance from supplied procurement facts. Costs 0.06 USDC per call via x402.
- [igneos-commerce-service-economics-bundle](skills/igneos-commerce-service-economics-bundle/SKILL.md) — Use this skill when you need to calculate service availability budget, API unit economics and revenue concentration from supplied metrics. Costs 0.06 USDC per call via x402.
- [igneos-developer-availability-budget](skills/igneos-developer-availability-budget/SKILL.md) — Use this skill when you need to calculate remaining downtime budget and observed service availability. Costs 0.005 USDC per call via x402.
- [igneos-documents-invoice-total-audit](skills/igneos-documents-invoice-total-audit/SKILL.md) — Use this skill when you need to reconcile extracted invoice totals before approving payment. Costs 0.005 USDC per call via x402.
- [igneos-finance-payment-reconciliation](skills/igneos-finance-payment-reconciliation/SKILL.md) — Use this skill when you need to compare expected and received payment amounts using an explicit tolerance. Costs 0.005 USDC per call via x402.
- [igneos-finance-portfolio-concentration](skills/igneos-finance-portfolio-concentration/SKILL.md) — Use this skill when you need to calculate largest position share and concentration index for supplied amounts. Costs 0.005 USDC per call via x402.
- [igneos-finance-treasury-planning-bundle](skills/igneos-finance-treasury-planning-bundle/SKILL.md) — Use this skill when you need to calculate loan obligations, conversion costs and cash runway from supplied assumptions. Costs 0.06 USDC per call via x402.
- [igneos-infra-cidr-overlap-check](skills/igneos-infra-cidr-overlap-check/SKILL.md) — Use this skill when you need to check IPv4 or IPv6 CIDR overlap, containment and address counts before allocating network ranges. Costs 0.003 USDC per call via x402.
- [igneos-infra-http-retry-policy](skills/igneos-infra-http-retry-policy/SKILL.md) — Use this skill when you need to calculate bounded exponential retry delay for a supplied HTTP status and Retry-After seconds. Costs 0.003 USDC per call via x402.
- [igneos-maps-geofence-check](skills/igneos-maps-geofence-check/SKILL.md) — Use this skill when you need to check whether a coordinate is inside a circular geofence using great-circle distance. Costs 0.003 USDC per call via x402.
- [igneos-travel-connection-buffer](skills/igneos-travel-connection-buffer/SKILL.md) — Use this skill when you need to evaluate connection time and minimum transfer buffer using timezone-aware timestamps. Costs 0.003 USDC per call via x402.
- [igneos-weather-crosswind-component](skills/igneos-weather-crosswind-component/SKILL.md) — Use this skill when you need to calculate runway crosswind, gust crosswind and headwind from supplied wind observations and compare with a supplied limit. Costs 0.005 USDC per call via x402.
- [igneos-agent-circuit-breaker-assessment](skills/igneos-agent-circuit-breaker-assessment/SKILL.md) — Recommend a circuit breaker state from failures, threshold and elapsed cooldown. No state is changed. Costs 0.005 USDC per call via x402.
- [igneos-agent-dependency-dag-validation](skills/igneos-agent-dependency-dag-validation/SKILL.md) — Validate a dependency graph and return deterministic execution order or cycle-blocked tasks. Costs 0.006 USDC per call via x402.
- [igneos-agent-event-sequence-gap-audit](skills/igneos-agent-event-sequence-gap-audit/SKILL.md) — Find missing sequence numbers, duplicates and descending adjacent events in a bounded range. Costs 0.005 USDC per call via x402.
- [igneos-agent-execution-trace-conformance](skills/igneos-agent-execution-trace-conformance/SKILL.md) — Compare an observed sequence of unique workflow step identifiers to a declared linear plan. Costs 0.015 USDC per call via x402.
- [igneos-agent-idempotency-batch-audit](skills/igneos-agent-idempotency-batch-audit/SKILL.md) — Identify repeated operation keys and conflicting payload fingerprints. No action is authorized. Costs 0.008 USDC per call via x402.
- [igneos-agent-queue-capacity-estimation](skills/igneos-agent-queue-capacity-estimation/SKILL.md) — Estimate steady queue capacity and backlog drain time in minutes. Minus one means no finite drain. Costs 0.005 USDC per call via x402.
- [igneos-agent-retry-deadline-planning](skills/igneos-agent-retry-deadline-planning/SKILL.md) — Plan exponential retries after a failed attempt, reserving time for each attempt before the deadline. Costs 0.004 USDC per call via x402.
- [igneos-agent-workflow-critical-path](skills/igneos-agent-workflow-critical-path/SKILL.md) — Calculate critical path, earliest starts and slack for tasks with fixed durations in seconds. Costs 0.01 USDC per call via x402.
- [igneos-security-permission-scope-diff](skills/igneos-security-permission-scope-diff/SKILL.md) — Compare explicit permission identifiers and flag additions on your sensitive-permission list. Costs 0.005 USDC per call via x402.
- [igneos-security-prompt-injection-heuristic](skills/igneos-security-prompt-injection-heuristic/SKILL.md) — Flag recognized instruction overrides and extraction patterns in nonsecret text. Heuristic score, not a security guarantee. Costs 0.008 USDC per call via x402.

## Paper trading, data bundles and Solana network status

- [igneos-paper-trading-open](skills/igneos-paper-trading-open/SKILL.md) — Open one simulated long or short slot using an on-chain USD oracle. No real order. Costs 0.01 USDC per call via x402.
- [igneos-paper-trading-positions](skills/igneos-paper-trading-positions/SKILL.md) — Read up to ten active paper positions belonging to the verified paying wallet, with P&L and ROI. Costs 0.002 USDC per call via x402.
- [igneos-paper-trading-renew](skills/igneos-paper-trading-renew/SKILL.md) — Prepay one to thirty additional 24-hour days for an active paper position at 0.005 USDC per day. Costs 0.005 USDC per call via x402.
- [igneos-evm-execution-context-bundle](skills/igneos-evm-execution-context-bundle/SKILL.md) — Base pool depth and fee-adjusted quote, finalized network state and Ethereum oracle reference prices. Costs 0.1 USDC per call via x402.
- [igneos-evm-wallet-exposure-bundle](skills/igneos-evm-wallet-exposure-bundle/SKILL.md) — Base wallet balances, token holdings and spender allowances with the finalized block of each check. Costs 0.1 USDC per call via x402.
- [igneos-market-reference-market-bundle](skills/igneos-market-reference-market-bundle/SKILL.md) — Ethereum oracle reference prices, stablecoin peg deviations and selected prior-price change, with source timestamps. Costs 0.1 USDC per call via x402.
- [igneos-solana-network-performance](skills/igneos-solana-network-performance/SKILL.md) — Solana recent performance samples, transaction rate, non-vote transaction count and slot rate. Costs 0.005 USDC per call via x402.

- [igneos-weather-point-forecast](skills/igneos-weather-point-forecast/SKILL.md) — Get upcoming National Weather Service forecast periods for a US latitude and longitude, with the nearest town and forecast grid. Costs 0.005 USDC per call via x402.
- [igneos-weather-point-active-alerts](skills/igneos-weather-point-active-alerts/SKILL.md) — Check active National Weather Service alerts covering a US latitude and longitude, with the affected areas. Costs 0.005 USDC per call via x402.
- [igneos-weather-point-current-conditions](skills/igneos-weather-point-current-conditions/SKILL.md) — Get the latest official weather observation from the National Weather Service station nearest a US latitude and longitude. Costs 0.005 USDC per call via x402.
- [igneos-maps-significant-earthquakes](skills/igneos-maps-significant-earthquakes/SKILL.md) — List the past week's significant earthquakes worldwide from USGS, with magnitude, place, tsunami flag and alert level. Costs 0.005 USDC per call via x402.
- [igneos-weather-point-hourly-forecast](skills/igneos-weather-point-hourly-forecast/SKILL.md) — Get the National Weather Service hour-by-hour forecast for a US latitude and longitude: temperature, wind and chance of rain for the next hours. Costs 0.005 USDC per call via x402.
- [igneos-finance-treasury-exchange-rate](skills/igneos-finance-treasury-exchange-rate/SKILL.md) — Treasury currency exchange rate: Returns the latest official US Treasury reporting rate for a major currency, in units per US dollar, with its effective date. Send a three-letter code such as EUR, JPY, GBP or CAD. Use it for invoices, customs paperwork, audit support and expense reports. Costs 0.005 USDC per call via x402.
- [igneos-finance-treasury-cash-balance](skills/igneos-finance-treasury-cash-balance/SKILL.md) — US Treasury cash balance: Returns the Treasury General Account closing balance from the latest Daily Treasury Statement, the prior statement's balance and the change, in millions of dollars. No input needed. Use it for liquidity dashboards, macro research and market reports. Costs 0.005 USDC per call via x402.
- [igneos-finance-treasury-average-interest-rate](skills/igneos-finance-treasury-average-interest-rate/SKILL.md) — Treasury average interest rate: Returns the US Treasury's average interest rate on outstanding marketable debt for the latest month, with the prior month and the change. Choose bills, notes, bonds, tips, frn or total. Use it for rate research, bond reports and cost-of-debt analysis. Costs 0.005 USDC per call via x402.
- [igneos-finance-treasury-auction-result](skills/igneos-finance-treasury-auction-result/SKILL.md) — Treasury auction result: Returns the latest completed US Treasury auction for a bill, note or bond term, with the high rate, bid-to-cover ratio, CUSIP, and auction, issue and maturity dates. Send a term such as 13-Week, 2-Year or 10-Year. Use it for bond desks, rate research and market reports. Costs 0.005 USDC per call via x402.
- [igneos-travel-airport-terminal-forecast](skills/igneos-travel-airport-terminal-forecast/SKILL.md) — Airport terminal forecast (TAF): Returns the current official TAF forecast for an airport, with its valid-from and valid-to times and the raw forecast text. Send a four-letter ICAO station code such as KDTW. Use it for flight planning, travel delay checks and pilot briefings. Costs 0.005 USDC per call via x402.
- [igneos-travel-airport-flight-category](skills/igneos-travel-airport-flight-category/SKILL.md) — Airport flight category: Returns the current FAA flight category (VFR, MVFR, IFR or LIFR) for an airport, with ceiling in feet and visibility in miles, worked out from its latest official METAR. Send a four-letter ICAO station code such as KDTW. Use it for go/no-go checks, flight planning and delay alerts. Costs 0.005 USDC per call via x402.
- [igneos-travel-airport-runway-wind](skills/igneos-travel-airport-runway-wind/SKILL.md) — Live runway wind: Returns the current headwind, crosswind and gust crosswind in knots for an airport runway, from the airport's latest official METAR. Send a four-letter ICAO code and a runway such as 22L; the runway heading is the runway number times ten degrees. Use it for takeoff and landing checks and pilot briefings. Costs 0.005 USDC per call via x402.
- [igneos-travel-airport-forecast-flight-category](skills/igneos-travel-airport-forecast-flight-category/SKILL.md) — Airport forecast flight category: Returns the FAA flight category (VFR, MVFR, IFR or LIFR) for each change period in an airport's current official TAF, with ceiling, visibility and the worst category still ahead. Temporary and probability groups are not included. Send a four-letter ICAO code such as KDTW. Use it for arrival planning and delay risk checks. Costs 0.005 USDC per call via x402.
- [igneos-travel-airport-weather-hazards](skills/igneos-travel-airport-weather-hazards/SKILL.md) — Airport weather hazards: Returns current weather at an airport in plain words, such as light rain and mist, with flags for thunderstorm, freezing precipitation, snow, hail, fog, low visibility, low ceiling and strong gusts, from its latest official METAR. Send a four-letter ICAO code such as KDTW. Use it for delay alerts and travel risk checks. Costs 0.005 USDC per call via x402.
- [igneos-travel-airport-surface-conditions](skills/igneos-travel-airport-surface-conditions/SKILL.md) — Airport surface conditions: Returns the current temperature and dew point in Celsius and Fahrenheit, relative humidity, altimeter pressure in inHg and hPa, and a fog risk rating for an airport, from its latest official METAR. Send a four-letter ICAO code such as KDTW. Use it for flight planning, travel apps and weather checks. Costs 0.005 USDC per call via x402.
- [igneos-agent-payment-self-test](skills/igneos-agent-payment-self-test/SKILL.md) — Payment self-test for agent wallets: Make one small paid call to confirm your pay-per-call client works end to end. Returns your echo text, the server time and the price paid, and the response header carries the settlement transaction. Use it to check a new wallet, a new SDK setup or a spending policy before real work. Costs 0.002 USDC per call via x402.
- [igneos-crypto-price](skills/igneos-crypto-price/SKILL.md) — Crypto price by symbol: Send a ticker such as BTC, ETH, SOL, XRP, DOGE or LINK and get the current USD price with its last update time and age in seconds. Prices come from Chainlink price feeds read on Ethereum, the same source DeFi protocols settle on. Use it for portfolio values, alerts, trading bots and price checks. Costs 0.002 USDC per call via x402.
- [igneos-finance-currency-convert](skills/igneos-finance-currency-convert/SKILL.md) — Currency converter: Send an amount with a from and to currency, such as 100 USD to EUR, and get the converted amount, the rate used and its date. Covers 31 currencies using the ECB euro reference rates, which the ECB publishes free of charge at www.ecb.europa.eu. For information, not for transactions. Costs 0.002 USDC per call via x402.
- [igneos-finance-exchange-rates](skills/igneos-finance-exchange-rates/SKILL.md) — Currency exchange rates: Send a base currency such as USD, EUR, GBP or JPY and get the latest daily rates for 30 other currencies with the rate date. Built on the ECB euro reference rates, which the ECB publishes free of charge at www.ecb.europa.eu. Use it for invoices, pricing, travel budgets and reports. For information, not for transactions. Costs 0.002 USDC per call via x402.
- [igneos-weather-city-forecast](skills/igneos-weather-city-forecast/SKILL.md) — Weather forecast by city: Send a city name such as Paris, Tokyo or Portland, OR and get current temperature in C and F, conditions, wind, humidity and pressure, the next six hours and a three-day outlook. Covers 34,000 cities worldwide with data from MET Norway. Add a two-letter country code to pick between cities that share a name. Costs 0.002 USDC per call via x402.
- [igneos-x402-category-demand](skills/igneos-x402-category-demand/SKILL.md) — Paid API category demand report: Pick a category (AI, Data, Finance, Blockchain, Verification, Content, Compute, Other or all) and get seller count, sellers with paying buyers, 30-day payments and volume, how concentrated the spend is, and the leaders by buyers and by volume. Use it for market research and product planning. Costs 0.01 USDC per call via x402.
- [igneos-x402-market-report](skills/igneos-x402-market-report/SKILL.md) — Agent payments market report: One call returns the whole pay-per-call API market, with total sellers, paying buyers and 30-day volume, how concentrated the spend is, a table by category, the top ten services by volume and the ten with the broadest buyer base. Use it for research, investor updates and product decisions. Costs 0.05 USDC per call via x402.
- [igneos-x402-new-listings](skills/igneos-x402-new-listings/SKILL.md) — New paid API listings: See the pay-per-call API services listed in the last 1 to 30 days, how many already have paying buyers, a breakdown by category and the newcomers with the most buyers. Use it to track new competitors, spot rising products early and find fresh APIs for your agent to use. Costs 0.005 USDC per call via x402.
- [igneos-x402-service-search](skills/igneos-x402-service-search/SKILL.md) — Paid API search with demand data: Search 1,500 pay-per-call API services by keyword. Returns how many sellers match, how many have paying buyers, 30-day payments and volume, and the top matches with price, endpoints and buyer counts. Use it to find an API your agent can pay for, or to check demand before building one. Costs 0.005 USDC per call via x402.
- [igneos-ethereum-balance](skills/igneos-ethereum-balance/SKILL.md) — Ethereum balance: Returns the native ETH balance of any Ethereum mainnet address at the latest block, in wei and ETH, with the block number and the checksummed address. Send a 0x address. Use it for wallet checks, payment confirmation and portfolio tools. Costs 0.002 USDC per call via x402.
- [igneos-ethereum-transaction](skills/igneos-ethereum-transaction/SKILL.md) — Ethereum transaction lookup: Returns a recent Ethereum mainnet transaction by hash (about the last year) with its status (success, failed or pending), sender, recipient, ETH value, block, confirmations, gas used and fee. Send a 0x transaction hash. Use it for payment confirmation, wallet tools and support bots. Costs 0.002 USDC per call via x402.
- [igneos-dns-lookup](skills/igneos-dns-lookup/SKILL.md) — DNS lookup: Returns the A, AAAA, CNAME, MX, NS, TXT, CAA or SOA records of any domain name with their TTLs, plus NOERROR or NXDOMAIN status, from public DNS resolvers. Send a domain and a record type. Use it for email setup checks, domain verification and uptime tools. Costs 0.005 USDC per call via x402.
- [igneos-domain-whois](skills/igneos-domain-whois/SKILL.md) — Domain WHOIS lookup: Returns whether a domain is registered, its registrar and IANA ID, creation, expiry and last-update dates, age in days, days to expiry, status codes, name servers, DNSSEC and the registrar's abuse email, straight from the registry's RDAP service. Send a domain name. Use it for domain research, brand protection and expiry alerts. Costs 0.005 USDC per call via x402.
