---
name: igneos-defi-aave-account
description: "Aave v3 position health check: Returns a wallet's total collateral, debt and remaining borrowing power in USD, loan-to-value and liquidation threshold, health factor with a status from safe to liquidatable, and how far collateral can fall before liquidation, read on-chain at one block. Send address and network (base or ethereum). Use it for liquidation alerts. Costs 0.003 USDC per call via x402."
---

# Igneos Defi Aave Account

Aave v3 position health check: Returns a wallet's total collateral, debt and remaining borrowing power in USD, loan-to-value and liquidation threshold, health factor with a status from safe to liquidatable, and how far collateral can fall before liquidation, read on-chain at one block. Send address and network (base or ethereum). Use it for liquidation alerts. Costs 0.003 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/defi/aave-account.php

MCP tool: defi_aave_account

Price: 0.003 USDC (3000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/defi/aave-account.php?address=0xF89fDBa5CA36EbE04f68003988FDC9837174cF5E&network=base"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["address", "network"], "properties": {"address": {"type": "string", "pattern": "^0x[0-9a-fA-F]{40}$"}, "network": {"type": "string", "enum": ["base", "ethereum"]}}}
```

Output schema:

```json
{"type": "object", "properties": {"address": {"type": "string"}, "network": {"type": "string"}, "protocol": {"type": "string"}, "block": {"type": "string"}, "hasPosition": {"type": "boolean"}, "totalCollateralUsd": {"type": "string"}, "totalDebtUsd": {"type": "string"}, "availableBorrowsUsd": {"type": "string"}, "ltvPercent": {"type": "string"}, "liquidationThresholdPercent": {"type": "string"}, "healthFactor": {"type": "string"}, "status": {"type": "string"}, "collateralDropToLiquidationPercent": {"type": "string"}, "observedAt": {"type": "string"}, "source": {"type": "string"}, "note": {"type": "string"}}, "required": ["address", "network", "protocol", "block", "hasPosition", "totalCollateralUsd", "totalDebtUsd", "availableBorrowsUsd", "ltvPercent", "liquidationThresholdPercent", "healthFactor", "status", "collateralDropToLiquidationPercent", "observedAt", "source", "note"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"address": "0xF89fDBa5CA36EbE04f68003988FDC9837174cF5E", "network": "base", "protocol": "Aave v3", "block": "23000000", "hasPosition": true, "totalCollateralUsd": "2500000.00", "totalDebtUsd": "1200000.00", "availableBorrowsUsd": "700000.00", "ltvPercent": "80.00", "liquidationThresholdPercent": "82.50", "healthFactor": "1.7188", "status": "watch", "collateralDropToLiquidationPercent": "41.82", "observedAt": "2026-12-05T04:00:00Z", "source": "Aave v3 Pool getUserAccountData, on-chain", "note": "Liquidation distance assumes debt and the collateral mix stay as they are; informational, not advice."}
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
