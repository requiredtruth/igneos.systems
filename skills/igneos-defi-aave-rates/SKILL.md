---
name: igneos-defi-aave-rates
description: "Aave lending rates: Returns Aave v3 supply and variable borrow APR and APY for one asset with total supplied, total borrowed, utilization and available liquidity, read on-chain at one block on Ethereum or Base. Send a network and an asset such as USDC, WETH, wstETH or cbBTC. Use it for yield comparison, treasury and DeFi agent decisions. Costs 0.003 USDC per call via x402."
---

# Igneos Defi Aave Rates

Aave lending rates: Returns Aave v3 supply and variable borrow APR and APY for one asset with total supplied, total borrowed, utilization and available liquidity, read on-chain at one block on Ethereum or Base. Send a network and an asset such as USDC, WETH, wstETH or cbBTC. Use it for yield comparison, treasury and DeFi agent decisions. Costs 0.003 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/defi/aave-rates.php

MCP tool: defi_aave_rates

Price: 0.003 USDC (3000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/defi/aave-rates.php?network=base&asset=USDC"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["network", "asset"], "properties": {"network": {"type": "string", "enum": ["base", "ethereum"]}, "asset": {"type": "string", "enum": ["DAI", "USDC", "USDT", "WBTC", "WETH", "cbBTC", "cbETH", "wstETH"]}}}
```

Output schema:

```json
{"type": "object", "properties": {"network": {"type": "string"}, "asset": {"type": "string"}, "assetAddress": {"type": "string"}, "protocol": {"type": "string"}, "block": {"type": "string"}, "supplyApr": {"type": "string"}, "supplyApy": {"type": "string"}, "borrowApr": {"type": "string"}, "borrowApy": {"type": "string"}, "unit": {"type": "string"}, "totalSupplied": {"type": "string"}, "totalBorrowed": {"type": "string"}, "availableLiquidity": {"type": "string"}, "utilization": {"type": "string"}, "rateUpdatedAt": {"type": "string"}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["network", "asset", "assetAddress", "protocol", "block", "supplyApr", "supplyApy", "borrowApr", "borrowApy", "unit", "totalSupplied", "totalBorrowed", "availableLiquidity", "utilization", "rateUpdatedAt", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"network": "base", "asset": "USDC", "assetAddress": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "protocol": "Aave v3", "block": "39000000", "supplyApr": "4.5000", "supplyApy": "4.6028", "borrowApr": "6.2000", "borrowApy": "6.3962", "unit": "percent", "totalSupplied": "400000000", "totalBorrowed": "300000000", "availableLiquidity": "100000000", "utilization": "75.0000", "rateUpdatedAt": "2026-12-05T03:59:00Z", "observedAt": "2026-12-05T04:00:00Z", "source": "Aave v3 Pool contract, on-chain"}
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
