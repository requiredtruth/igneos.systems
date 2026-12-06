---
name: igneos-evm-wallet-age
description: "Wallet age check for a Base address: Returns the block and date it first became active, its first outgoing transaction or contract creation, age in days with a verdict from brand new to mature, outgoing transaction count and whether it is a contract, from archive chain state. Send address and network=base. Use it for counterparty and sybil checks. Costs 0.005 USDC per call via x402."
---

# Igneos Evm Wallet Age

Wallet age check for a Base address: Returns the block and date it first became active, its first outgoing transaction or contract creation, age in days with a verdict from brand new to mature, outgoing transaction count and whether it is a contract, from archive chain state. Send address and network=base. Use it for counterparty and sybil checks. Costs 0.005 USDC per call via x402.

## Data source and freshness

Base chain observations for state reads, or calculations from the supplied inputs for fee budgets. See returned block and timestamp fields where supplied.

## Request

GET https://igneos.systems/api/v1/evm/wallet-age.php

MCP tool: evm_wallet_age

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/evm/wallet-age.php?address=0xF89fDBa5CA36EbE04f68003988FDC9837174cF5E&network=base"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["address", "network"], "properties": {"address": {"type": "string", "pattern": "^0x[0-9a-fA-F]{40}$"}, "network": {"type": "string", "enum": ["base"]}}}
```

Output schema:

```json
{"type": "object", "properties": {"address": {"type": "string"}, "network": {"type": "string"}, "chainId": {"type": "string"}, "isContract": {"type": "boolean"}, "outgoingTransactionCount": {"type": "integer"}, "firstActivityBlock": {"type": "integer"}, "firstActivityAt": {"type": "string"}, "ageDays": {"type": "integer"}, "verdict": {"type": "string"}, "basis": {"type": "string"}, "latestBlock": {"type": "integer"}, "observedAt": {"type": "string"}, "source": {"type": "string"}, "note": {"type": "string"}}, "required": ["address", "network", "chainId", "isContract", "outgoingTransactionCount", "firstActivityBlock", "firstActivityAt", "ageDays", "verdict", "basis", "latestBlock", "observedAt", "source", "note"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"address": "0xF89fDBa5CA36EbE04f68003988FDC9837174cF5E", "network": "base", "chainId": "8453", "isContract": false, "outgoingTransactionCount": 12, "firstActivityBlock": 52345678, "firstActivityAt": "2023-11-15T12:45:45Z", "ageDays": 1115, "verdict": "mature", "basis": "first_outgoing_transaction", "latestBlock": 80000000, "observedAt": "2026-12-05T04:00:00Z", "source": "archive chain state: nonce or code by binary search, then the block timestamp", "note": "A wallet that has only received funds has no outgoing transaction: ageDays is -1."}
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
