---
name: igneos-ethereum-transaction
description: "Ethereum transaction lookup: Returns a recent Ethereum mainnet transaction by hash (about the last year) with its status (success, failed or pending), sender, recipient, ETH value, block, confirmations, gas used and fee. Send a 0x transaction hash. Use it for payment confirmation, wallet tools and support bots. Costs 0.002 USDC per call via x402."
---

# Igneos Ethereum Transaction

Ethereum transaction lookup: Returns a recent Ethereum mainnet transaction by hash (about the last year) with its status (success, failed or pending), sender, recipient, ETH value, block, confirmations, gas used and fee. Send a 0x transaction hash. Use it for payment confirmation, wallet tools and support bots. Costs 0.002 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/ethereum/transaction.php

MCP tool: ethereum_transaction

Price: 0.002 USDC (2000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/ethereum/transaction.php?hash=0xabababababababababababababababababababababababababababababababab"
```

Input schema:

```json
{"type": "object", "properties": {"hash": {"type": "string"}}, "required": ["hash"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"network": {"type": "string"}, "chainId": {"type": "string"}, "hash": {"type": "string"}, "from": {"type": "string"}, "to": {"type": "string"}, "valueWei": {"type": "string"}, "valueEth": {"type": "string"}, "status": {"type": "string"}, "block": {"type": "string"}, "confirmations": {"type": "string"}, "gasUsed": {"type": "string"}, "feeEth": {"type": "string"}, "source": {"type": "string"}}, "required": ["network", "chainId", "hash", "from", "to", "valueWei", "valueEth", "status", "block", "confirmations", "gasUsed", "feeEth", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"network": "ethereum", "chainId": "1", "hash": "0xabababababababababababababababababababababababababababababababab", "from": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "to": "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed", "valueWei": "250000000000000000", "valueEth": "0.25", "status": "success", "block": "23949990", "confirmations": "11", "gasUsed": "21000", "feeEth": "0.00021", "source": "Ethereum mainnet public chain state"}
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
