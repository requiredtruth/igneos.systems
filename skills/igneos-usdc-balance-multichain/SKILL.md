---
name: igneos-usdc-balance-multichain
description: "USDC balance on every major chain: Returns the native USDC balance of one wallet on Ethereum, Base, Polygon, Arbitrum, OP Mainnet, Avalanche, Linea and Unichain in a single call, with a total, the chains that hold funds and each chain's block. Send a 0x address. Use it for treasury checks, payment confirmation and agent budget tools. Costs 0.005 USDC per call via x402."
---

# Igneos Usdc Balance Multichain

USDC balance on every major chain: Returns the native USDC balance of one wallet on Ethereum, Base, Polygon, Arbitrum, OP Mainnet, Avalanche, Linea and Unichain in a single call, with a total, the chains that hold funds and each chain's block. Send a 0x address. Use it for treasury checks, payment confirmation and agent budget tools. Costs 0.005 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/usdc/balance-multichain.php

MCP tool: usdc_balance_multichain

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/usdc/balance-multichain.php?address=0xeaC02deb70Bf5bed13A83dF27ea1E82e3B635B15"
```

Input schema:

```json
{"type": "object", "properties": {"address": {"type": "string", "pattern": "^0x[0-9a-fA-F]{40}$"}}, "required": ["address"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"address": {"type": "string"}, "totalUsdcUnits": {"type": "string"}, "totalUsdc": {"type": "string"}, "chainsChecked": {"type": "integer"}, "chainsUnavailable": {"type": "array", "items": {"type": "string", "enum": ["arbitrum", "avalanche", "base", "ethereum", "linea", "optimism", "polygon", "unichain"]}, "maxItems": 8}, "chainsWithBalance": {"type": "array", "items": {"type": "string", "enum": ["arbitrum", "avalanche", "base", "ethereum", "linea", "optimism", "polygon", "unichain"]}, "maxItems": 8}, "complete": {"type": "boolean"}, "balances": {"type": "array", "items": {"type": "object", "properties": {"network": {"type": "string"}, "chainId": {"type": "string"}, "status": {"type": "string"}, "block": {"type": "string"}, "usdcUnits": {"type": "string"}, "usdc": {"type": "string"}, "usdcContract": {"type": "string"}}, "required": ["network", "chainId", "status", "block", "usdcUnits", "usdc", "usdcContract"], "additionalProperties": false}, "maxItems": 8}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["address", "totalUsdcUnits", "totalUsdc", "chainsChecked", "chainsUnavailable", "chainsWithBalance", "complete", "balances", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"address": "0xeaC02deb70Bf5bed13A83dF27ea1E82e3B635B15", "totalUsdcUnits": "13323085", "totalUsdc": "13.323085", "chainsChecked": 8, "chainsUnavailable": [], "chainsWithBalance": ["base", "polygon"], "complete": true, "balances": [{"network": "ethereum", "chainId": "1", "status": "ok", "block": "1000001", "usdcUnits": "0", "usdc": "0", "usdcContract": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"}, {"network": "base", "chainId": "8453", "status": "ok", "block": "1008453", "usdcUnits": "13280711", "usdc": "13.280711", "usdcContract": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"}, {"network": "polygon", "chainId": "137", "status": "ok", "block": "1000137", "usdcUnits": "42374", "usdc": "0.042374", "usdcContract": "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359"}, {"network": "arbitrum", "chainId": "42161", "status": "ok", "block": "1042161", "usdcUnits": "0", "usdc": "0", "usdcContract": "0xaf88d065e77c8cC2239327C5EDb3A432268e5831"}, {"network": "optimism", "chainId": "10", "status": "ok", "block": "1000010", "usdcUnits": "0", "usdc": "0", "usdcContract": "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85"}, {"network": "avalanche", "chainId": "43114", "status": "ok", "block": "1043114", "usdcUnits": "0", "usdc": "0", "usdcContract": "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E"}, {"network": "linea", "chainId": "59144", "status": "ok", "block": "1059144", "usdcUnits": "0", "usdc": "0", "usdcContract": "0x176211869cA2b568f2A7D4EE941E073a821EE1ff"}, {"network": "unichain", "chainId": "130", "status": "ok", "block": "1000130", "usdcUnits": "0", "usdc": "0", "usdcContract": "0x078D782b760474a361dDA0AF3839290b0EF57AD6"}], "observedAt": "2026-12-05T04:00:00Z", "source": "public chain state, Circle native USDC contracts"}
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
