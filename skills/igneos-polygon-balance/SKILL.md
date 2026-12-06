---
name: igneos-polygon-balance
description: "Polygon balance: Returns the native POL and USDC balance of any Polygon PoS address at the latest block, in base units and decimals, with the block number and the checksummed address. Send a 0x address. Use it for wallet checks, payment confirmation and portfolio tools. Costs 0.002 USDC per call via x402."
---

# Igneos Polygon Balance

Polygon balance: Returns the native POL and USDC balance of any Polygon PoS address at the latest block, in base units and decimals, with the block number and the checksummed address. Send a 0x address. Use it for wallet checks, payment confirmation and portfolio tools. Costs 0.002 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/polygon/balance.php

MCP tool: polygon_balance

Price: 0.002 USDC (2000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/polygon/balance.php?address=0xeaC02deb70Bf5bed13A83dF27ea1E82e3B635B15"
```

Input schema:

```json
{"type": "object", "properties": {"address": {"type": "string", "pattern": "^0x[0-9a-fA-F]{40}$"}}, "required": ["address"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"network": {"type": "string"}, "chainId": {"type": "string"}, "address": {"type": "string"}, "block": {"type": "string"}, "polWei": {"type": "string"}, "pol": {"type": "string"}, "usdcUnits": {"type": "string"}, "usdc": {"type": "string"}, "usdcContract": {"type": "string"}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["network", "chainId", "address", "block", "polWei", "pol", "usdcUnits", "usdc", "usdcContract", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"network": "polygon", "chainId": "137", "address": "0xeaC02deb70Bf5bed13A83dF27ea1E82e3B635B15", "block": "39000000", "polWei": "4200000000000000", "pol": "0.0042", "usdcUnits": "14428711", "usdc": "14.428711", "usdcContract": "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", "observedAt": "2026-12-05T04:00:00Z", "source": "Polygon PoS public chain state"}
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
