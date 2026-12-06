---
name: igneos-bitcoin-fees
description: "Bitcoin fee estimate: Returns Bitcoin fee rates right now in sat/vB for the next block, 30 minutes, 1 hour, economy and minimum, the fee in sats for typical 1-input 2-output SegWit, Taproot and legacy payments, mempool size and the tip block height. No input needed. Use it to price Bitcoin payments and time sends. Costs 0.002 USDC per call via x402."
---

# Igneos Bitcoin Fees

Bitcoin fee estimate: Returns Bitcoin fee rates right now in sat/vB for the next block, 30 minutes, 1 hour, economy and minimum, the fee in sats for typical 1-input 2-output SegWit, Taproot and legacy payments, mempool size and the tip block height. No input needed. Use it to price Bitcoin payments and time sends. Costs 0.002 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/bitcoin/fees.php

MCP tool: bitcoin_fees

Price: 0.002 USDC (2000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/bitcoin/fees.php"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "properties": {}}
```

Output schema:

```json
{"type": "object", "properties": {"network": {"type": "string"}, "tipHeight": {"type": "string"}, "feeRates": {"type": "object", "properties": {"fastest": {"type": "string"}, "halfHour": {"type": "string"}, "hour": {"type": "string"}, "economy": {"type": "string"}, "minimum": {"type": "string"}}, "required": ["fastest", "halfHour", "hour", "economy", "minimum"], "additionalProperties": false}, "unit": {"type": "string"}, "typicalCosts": {"type": "array", "items": {"type": "object", "properties": {"template": {"type": "string"}, "vbytes": {"type": "integer"}, "fastestSats": {"type": "string"}, "halfHourSats": {"type": "string"}, "hourSats": {"type": "string"}, "economySats": {"type": "string"}, "minimumSats": {"type": "string"}}, "required": ["template", "vbytes", "fastestSats", "halfHourSats", "hourSats", "economySats", "minimumSats"], "additionalProperties": false}, "maxItems": 3}, "mempoolTxCount": {"type": "string"}, "mempoolVsize": {"type": "string"}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["network", "tipHeight", "feeRates", "unit", "typicalCosts", "mempoolTxCount", "mempoolVsize", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"network": "bitcoin", "tipHeight": "927500", "feeRates": {"fastest": "12", "halfHour": "9", "hour": "7", "economy": "3", "minimum": "1"}, "unit": "sat/vB", "typicalCosts": [{"template": "p2wpkh1in2out", "vbytes": 141, "fastestSats": "1692", "halfHourSats": "1269", "hourSats": "987", "economySats": "423", "minimumSats": "141"}, {"template": "p2tr1in2out", "vbytes": 154, "fastestSats": "1848", "halfHourSats": "1386", "hourSats": "1078", "economySats": "462", "minimumSats": "154"}, {"template": "p2pkh1in2out", "vbytes": 226, "fastestSats": "2712", "halfHourSats": "2034", "hourSats": "1582", "economySats": "678", "minimumSats": "226"}], "mempoolTxCount": "41234", "mempoolVsize": "23456789", "observedAt": "2026-12-05T04:00:00Z", "source": "mempool.space"}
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
