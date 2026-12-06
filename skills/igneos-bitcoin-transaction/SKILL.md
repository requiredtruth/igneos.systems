---
name: igneos-bitcoin-transaction
description: "Bitcoin transaction lookup: Returns a Bitcoin transaction by txid with its status (confirmed or in mempool), block height, hash and time, confirmations, fee in sats and sat/vB, size, input and output counts, total sent and each output address and amount. Send a 64-character txid. Use it for payment confirmation, wallet tools and support bots. Costs 0.002 USDC per call via x402."
---

# Igneos Bitcoin Transaction

Bitcoin transaction lookup: Returns a Bitcoin transaction by txid with its status (confirmed or in mempool), block height, hash and time, confirmations, fee in sats and sat/vB, size, input and output counts, total sent and each output address and amount. Send a 64-character txid. Use it for payment confirmation, wallet tools and support bots. Costs 0.002 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/bitcoin/transaction.php

MCP tool: bitcoin_transaction

Price: 0.002 USDC (2000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/bitcoin/transaction.php?txid=a1075db55d416d3ca199f55b6084e2115b9345e16c5cf302fc80e9d5fbf5d48d"
```

Input schema:

```json
{"type": "object", "properties": {"txid": {"type": "string", "pattern": "^[0-9a-fA-F]{64}$"}}, "required": ["txid"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"network": {"type": "string"}, "txid": {"type": "string"}, "status": {"type": "string"}, "blockHeight": {"type": "string"}, "blockHash": {"type": "string"}, "blockTime": {"type": "string"}, "confirmations": {"type": "string"}, "feeSats": {"type": "string"}, "feeRate": {"type": "string"}, "vsize": {"type": "string"}, "sizeBytes": {"type": "string"}, "weight": {"type": "string"}, "coinbase": {"type": "boolean"}, "inputCount": {"type": "integer"}, "outputCount": {"type": "integer"}, "totalOutputBtc": {"type": "string"}, "outputs": {"type": "array", "items": {"type": "object", "properties": {"address": {"type": "string"}, "btc": {"type": "string"}, "sats": {"type": "string"}}, "required": ["address", "btc", "sats"], "additionalProperties": false}, "maxItems": 20}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["network", "txid", "status", "blockHeight", "blockHash", "blockTime", "confirmations", "feeSats", "feeRate", "vsize", "sizeBytes", "weight", "coinbase", "inputCount", "outputCount", "totalOutputBtc", "outputs", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"network": "bitcoin", "txid": "a1075db55d416d3ca199f55b6084e2115b9345e16c5cf302fc80e9d5fbf5d48d", "status": "confirmed", "blockHeight": "57043", "blockHash": "00000000152340ca42227603908689183edc47355204e7aca59383b0aaac1fd8", "blockTime": "2010-05-22T18:16:31Z", "confirmations": "921894", "feeSats": "0", "feeRate": "0.00", "vsize": "1365", "sizeBytes": "1365", "weight": "5460", "coinbase": false, "inputCount": 131, "outputCount": 1, "totalOutputBtc": "10000", "outputs": [{"address": "17SkEw2md5avVNyYgj6RiXuQKNwkXaxFyQ", "btc": "10000", "sats": "1000000000000"}], "observedAt": "2026-12-05T04:00:00Z", "source": "mempool.space"}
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
