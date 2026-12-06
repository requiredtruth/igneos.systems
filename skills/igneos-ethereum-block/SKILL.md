---
name: igneos-ethereum-block
description: "Ethereum block lookup: Returns an Ethereum mainnet block by number or tag (latest, safe, finalized) with its hash, parent, timestamp and age, transaction count, gas used and limit, base fee, fee recipient, blob gas, withdrawals and confirmations. Send a block number or tag. Use it for block explorers, fee tracking and confirmation checks. Costs 0.002 USDC per call via x402."
---

# Igneos Ethereum Block

Ethereum block lookup: Returns an Ethereum mainnet block by number or tag (latest, safe, finalized) with its hash, parent, timestamp and age, transaction count, gas used and limit, base fee, fee recipient, blob gas, withdrawals and confirmations. Send a block number or tag. Use it for block explorers, fee tracking and confirmation checks. Costs 0.002 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/ethereum/block.php

MCP tool: ethereum_block

Price: 0.002 USDC (2000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/ethereum/block.php?block=finalized"
```

Input schema:

```json
{"type": "object", "properties": {"block": {"type": "string", "pattern": "^(latest|safe|finalized|[0-9]{1,10}|0x[0-9a-fA-F]{1,9})$"}}, "required": ["block"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"network": {"type": "string"}, "chainId": {"type": "string"}, "requested": {"type": "string"}, "number": {"type": "string"}, "hash": {"type": "string"}, "parentHash": {"type": "string"}, "timestamp": {"type": "string"}, "unixTime": {"type": "string"}, "ageSeconds": {"type": "string"}, "confirmations": {"type": "string"}, "transactionCount": {"type": "integer"}, "gasUsed": {"type": "string"}, "gasLimit": {"type": "string"}, "gasUsedPercent": {"type": "string"}, "baseFeeGwei": {"type": "string"}, "feeRecipient": {"type": "string"}, "blobGasUsed": {"type": "string"}, "withdrawalCount": {"type": "integer"}, "sizeBytes": {"type": "string"}, "source": {"type": "string"}}, "required": ["network", "chainId", "requested", "number", "hash", "parentHash", "timestamp", "unixTime", "ageSeconds", "confirmations", "transactionCount", "gasUsed", "gasLimit", "gasUsedPercent", "baseFeeGwei", "feeRecipient", "blobGasUsed", "withdrawalCount", "sizeBytes", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"network": "ethereum", "chainId": "1", "requested": "finalized", "number": "23950036", "hash": "0x00000000000000000000000000000000000000000000000000000000016d72d4", "parentHash": "0x00000000000000000000000000000000000000000000000000000000016d72d3", "timestamp": "2026-12-05T03:46:42Z", "unixTime": "1796442402", "ageSeconds": "798", "confirmations": "65", "transactionCount": 150, "gasUsed": "18000000", "gasLimit": "36000000", "gasUsedPercent": "50.00", "baseFeeGwei": "1.23456789", "feeRecipient": "0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5", "blobGasUsed": "393216", "withdrawalCount": 16, "sizeBytes": "98765", "source": "Ethereum mainnet public chain state"}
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
