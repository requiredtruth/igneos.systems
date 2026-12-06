---
name: igneos-solana-balance
description: "Solana balance: Returns the native SOL balance of any Solana mainnet address at the latest finalized slot, in lamports and SOL, with the slot number. Send a base58 address. Use it for wallet checks, payment confirmation and portfolio tools. Costs 0.002 USDC per call via x402."
---

# Igneos Solana Balance

Solana balance: Returns the native SOL balance of any Solana mainnet address at the latest finalized slot, in lamports and SOL, with the slot number. Send a base58 address. Use it for wallet checks, payment confirmation and portfolio tools. Costs 0.002 USDC per call via x402.

## Data source and freshness

Solana chain data when the operation reads the network; fee-budget calculations use the supplied inputs. See the returned slots and timestamps where supplied.

## Request

GET https://igneos.systems/api/v1/solana/balance.php

MCP tool: solana_balance

Price: 0.002 USDC (2000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/solana/balance.php?address=vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg"
```

Input schema:

```json
{"type": "object", "properties": {"address": {"type": "string", "minLength": 32, "maxLength": 44, "pattern": "^[1-9A-HJ-NP-Za-km-z]{32,44}$"}}, "required": ["address"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"network": {"type": "string"}, "cluster": {"type": "string"}, "address": {"type": "string"}, "slot": {"type": "string"}, "commitment": {"type": "string"}, "balanceLamports": {"type": "string"}, "balanceSol": {"type": "string"}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["network", "cluster", "address", "slot", "commitment", "balanceLamports", "balanceSol", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"network": "solana", "cluster": "mainnet-beta", "address": "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg", "slot": "383000000", "commitment": "finalized", "balanceLamports": "2500000001", "balanceSol": "2.500000001", "observedAt": "2026-12-05T04:00:00Z", "source": "Solana mainnet public chain state"}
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
