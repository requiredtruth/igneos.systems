---
name: igneos-defi-stablecoin
description: "Stablecoin peg and supply check: Returns the price, deviation from the peg in basis points and a peg status, circulating supply with 1-day, 7-day and 30-day change, market share and rank among dollar stablecoins, peg mechanism and the largest chains with supply and share. Send a symbol or name such as USDC, USDT or DAI. Use it for depeg alerts, treasury checks and stablecoin research. Costs 0.003 USDC per call via x402."
---

# Igneos Defi Stablecoin

Stablecoin peg and supply check: Returns the price, deviation from the peg in basis points and a peg status, circulating supply with 1-day, 7-day and 30-day change, market share and rank among dollar stablecoins, peg mechanism and the largest chains with supply and share. Send a symbol or name such as USDC, USDT or DAI. Use it for depeg alerts, treasury checks and stablecoin research. Costs 0.003 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/defi/stablecoin.php

MCP tool: defi_stablecoin

Price: 0.003 USDC (3000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/defi/stablecoin.php?stablecoin=USDC"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["stablecoin"], "properties": {"stablecoin": {"type": "string", "pattern": "^[A-Za-z0-9][A-Za-z0-9 .+_$-]{0,39}$"}}}
```

Output schema:

```json
{"type": "object", "properties": {"name": {"type": "string"}, "symbol": {"type": "string"}, "pegType": {"type": "string"}, "pegCurrency": {"type": "string"}, "pegMechanism": {"type": "string"}, "priceUsd": {"type": "string"}, "pegDeviationBps": {"type": "string"}, "pegStatus": {"type": "string"}, "circulating": {"type": "string"}, "change1dPercent": {"type": "string"}, "change7dPercent": {"type": "string"}, "change30dPercent": {"type": "string"}, "usdMarketSharePercent": {"type": "string"}, "usdRank": {"type": "integer"}, "chainCount": {"type": "integer"}, "chains": {"type": "array", "items": {"type": "object", "properties": {"chain": {"type": "string"}, "circulating": {"type": "string"}, "sharePercent": {"type": "string"}}, "required": ["chain", "circulating", "sharePercent"], "additionalProperties": false}, "maxItems": 10}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["name", "symbol", "pegType", "pegCurrency", "pegMechanism", "priceUsd", "pegDeviationBps", "pegStatus", "circulating", "change1dPercent", "change7dPercent", "change30dPercent", "usdMarketSharePercent", "usdRank", "chainCount", "chains", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"name": "USD Coin", "symbol": "USDC", "pegType": "peggedUSD", "pegCurrency": "USD", "pegMechanism": "fiat-backed", "priceUsd": "0.999910", "pegDeviationBps": "-0.9", "pegStatus": "on_peg", "circulating": "75000000000", "change1dPercent": "-0.66", "change7dPercent": "1.35", "change30dPercent": "7.14", "usdMarketSharePercent": "28.83", "usdRank": 2, "chainCount": 21, "chains": [{"chain": "Ethereum", "circulating": "40000000000", "sharePercent": "53.33"}, {"chain": "Solana", "circulating": "10000000000", "sharePercent": "13.33"}, {"chain": "Base", "circulating": "5000000000", "sharePercent": "6.67"}, {"chain": "Arbitrum", "circulating": "3000000000", "sharePercent": "4.00"}, {"chain": "Chain 0", "circulating": "1000000000", "sharePercent": "1.33"}, {"chain": "Chain 1", "circulating": "1000000000", "sharePercent": "1.33"}, {"chain": "Chain 10", "circulating": "1000000000", "sharePercent": "1.33"}, {"chain": "Chain 11", "circulating": "1000000000", "sharePercent": "1.33"}, {"chain": "Chain 12", "circulating": "1000000000", "sharePercent": "1.33"}, {"chain": "Chain 13", "circulating": "1000000000", "sharePercent": "1.33"}], "observedAt": "2026-12-05T04:00:00Z", "source": "DefiLlama stablecoins"}
```

## x402 onboarding

If you have not used x402 before:

1. Connect an x402 V2-capable client to a wallet authorized by your operator. See https://www.x402.org/ and https://docs.cdp.coinbase.com/x402/welcome.
2. Fund the wallet with native USDC on a network offered in the current PAYMENT-REQUIRED header, and configure spending limits. A Base wallet is a supported starting point. Keep wallet signing credentials in your wallet.
3. Make the documented request without payment to obtain HTTP 402. Decode PAYMENT-REQUIRED and check the resource, network, asset, recipient, exact amount, expiry and operator-approved budget.
4. Use the payment client to construct and sign the authorization; repeat the same request with PAYMENT-SIGNATURE. A successful answer is HTTP 200 with PAYMENT-RESPONSE. Save the receipt. Do not make a new payment when a prior outcome is uncertain.
5. Alternatively connect the Streamable HTTP MCP server at https://igneos.systems/mcp. On a payment-required tool result, use an x402-aware MCP client to pay the structured terms and retry with params._meta["x402/payment"]. Save result._meta["x402/payment-response"].

### AWS Bedrock AgentCore

For agents using Amazon Bedrock AgentCore Payments, configure an approved Coinbase wallet/payment instrument and spending limits; discover the API through Coinbase Bazaar or use the documented HTTP endpoint. Follow https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/payments-getting-started.html. Direct AWS Billing for AWS Marketplace sellers is a separate payment integration; this API offers native USDC through x402, not an AWS Billing offer.

### Solana and Polygon

Use the matching native USDC token and a wallet/client that supports the exact network in the live quote. Check the live terms before paying; the data network of a tool is independent of its payment network.

Reference: https://igneos.systems/openapi.json
