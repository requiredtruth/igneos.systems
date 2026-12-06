---
name: igneos-defi-tvl
description: "DeFi protocol TVL: Returns a DeFi protocol's total value locked in USD with 1-hour, 1-day and 7-day change, its category, its rank by TVL and the TVL on each chain it runs on. Send a protocol name or slug such as aave, lido, uniswap or eigenlayer. Use it for DeFi research, risk checks and market reports. Costs 0.002 USDC per call via x402."
---

# Igneos Defi Tvl

DeFi protocol TVL: Returns a DeFi protocol's total value locked in USD with 1-hour, 1-day and 7-day change, its category, its rank by TVL and the TVL on each chain it runs on. Send a protocol name or slug such as aave, lido, uniswap or eigenlayer. Use it for DeFi research, risk checks and market reports. Costs 0.002 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/defi/tvl.php

MCP tool: defi_tvl

Price: 0.002 USDC (2000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/defi/tvl.php?protocol=aave"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["protocol"], "properties": {"protocol": {"type": "string", "pattern": "^[A-Za-z0-9][A-Za-z0-9 .+_-]{0,59}$"}}}
```

Output schema:

```json
{"type": "object", "properties": {"protocol": {"type": "string"}, "slug": {"type": "string"}, "category": {"type": "string"}, "tvlUsd": {"type": "string"}, "change1hPercent": {"type": "string"}, "change1dPercent": {"type": "string"}, "change7dPercent": {"type": "string"}, "rank": {"type": "string"}, "chainCount": {"type": "integer"}, "chains": {"type": "array", "items": {"type": "object", "properties": {"chain": {"type": "string"}, "tvlUsd": {"type": "string"}}, "required": ["chain", "tvlUsd"], "additionalProperties": false}, "maxItems": 15}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["protocol", "slug", "category", "tvlUsd", "change1hPercent", "change1dPercent", "change7dPercent", "rank", "chainCount", "chains", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"protocol": "Aave V3", "slug": "aave-v3", "category": "Lending", "tvlUsd": "30123456789", "change1hPercent": "0.12", "change1dPercent": "-1.23", "change7dPercent": "5.50", "rank": "2", "chainCount": 3, "chains": [{"chain": "Ethereum", "tvlUsd": "25000000000"}, {"chain": "Base", "tvlUsd": "3000000000"}, {"chain": "Arbitrum", "tvlUsd": "2123456789"}], "observedAt": "2026-12-05T04:00:00Z", "source": "DefiLlama public TVL data"}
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
