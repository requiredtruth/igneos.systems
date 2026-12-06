---
name: igneos-evm-native-balance-multichain
description: "Native balance on twelve chains: Returns the native coin balance (ETH, POL, BNB, AVAX, xDAI, S) of one wallet on Ethereum, Base, Arbitrum, OP Mainnet, Polygon, BNB Chain, Avalanche, Linea, Scroll, Unichain, Gnosis and Sonic in a single call, with the chains that hold funds. Send a 0x address. Use it for gas funding checks, wallet tools and agent budgets. Costs 0.005 USDC per call via x402."
---

# Igneos Evm Native Balance Multichain

Native balance on twelve chains: Returns the native coin balance (ETH, POL, BNB, AVAX, xDAI, S) of one wallet on Ethereum, Base, Arbitrum, OP Mainnet, Polygon, BNB Chain, Avalanche, Linea, Scroll, Unichain, Gnosis and Sonic in a single call, with the chains that hold funds. Send a 0x address. Use it for gas funding checks, wallet tools and agent budgets. Costs 0.005 USDC per call via x402.

## Data source and freshness

Base chain observations for state reads, or calculations from the supplied inputs for fee budgets. See returned block and timestamp fields where supplied.

## Request

GET https://igneos.systems/api/v1/evm/native-balance-multichain.php

MCP tool: evm_native_balance_multichain

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/evm/native-balance-multichain.php?address=0xF89fDBa5CA36EbE04f68003988FDC9837174cF5E"
```

Input schema:

```json
{"type": "object", "properties": {"address": {"type": "string", "pattern": "^0x[0-9a-fA-F]{40}$"}}, "required": ["address"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"address": {"type": "string"}, "chainsChecked": {"type": "integer"}, "chainsUnavailable": {"type": "array", "items": {"type": "string", "enum": ["arbitrum", "avalanche", "base", "bsc", "ethereum", "gnosis", "linea", "optimism", "polygon", "scroll", "sonic", "unichain"]}, "maxItems": 12}, "chainsWithBalance": {"type": "array", "items": {"type": "string", "enum": ["arbitrum", "avalanche", "base", "bsc", "ethereum", "gnosis", "linea", "optimism", "polygon", "scroll", "sonic", "unichain"]}, "maxItems": 12}, "complete": {"type": "boolean"}, "balances": {"type": "array", "items": {"type": "object", "properties": {"network": {"type": "string"}, "chainId": {"type": "string"}, "symbol": {"type": "string"}, "status": {"type": "string"}, "balanceWei": {"type": "string"}, "balance": {"type": "string"}}, "required": ["network", "chainId", "symbol", "status", "balanceWei", "balance"], "additionalProperties": false}, "maxItems": 12}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["address", "chainsChecked", "chainsUnavailable", "chainsWithBalance", "complete", "balances", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"address": "0xF89fDBa5CA36EbE04f68003988FDC9837174cF5E", "chainsChecked": 12, "chainsUnavailable": [], "chainsWithBalance": ["base", "polygon"], "complete": true, "balances": [{"network": "ethereum", "chainId": "1", "symbol": "ETH", "status": "ok", "balanceWei": "0", "balance": "0"}, {"network": "base", "chainId": "8453", "symbol": "ETH", "status": "ok", "balanceWei": "593940000000000", "balance": "0.00059394"}, {"network": "arbitrum", "chainId": "42161", "symbol": "ETH", "status": "ok", "balanceWei": "0", "balance": "0"}, {"network": "optimism", "chainId": "10", "symbol": "ETH", "status": "ok", "balanceWei": "0", "balance": "0"}, {"network": "polygon", "chainId": "137", "symbol": "POL", "status": "ok", "balanceWei": "24018724133476551461", "balance": "24.018724133476551461"}, {"network": "bsc", "chainId": "56", "symbol": "BNB", "status": "ok", "balanceWei": "0", "balance": "0"}, {"network": "avalanche", "chainId": "43114", "symbol": "AVAX", "status": "ok", "balanceWei": "0", "balance": "0"}, {"network": "linea", "chainId": "59144", "symbol": "ETH", "status": "ok", "balanceWei": "0", "balance": "0"}, {"network": "scroll", "chainId": "534352", "symbol": "ETH", "status": "ok", "balanceWei": "0", "balance": "0"}, {"network": "unichain", "chainId": "130", "symbol": "ETH", "status": "ok", "balanceWei": "0", "balance": "0"}, {"network": "gnosis", "chainId": "100", "symbol": "xDAI", "status": "ok", "balanceWei": "0", "balance": "0"}, {"network": "sonic", "chainId": "146", "symbol": "S", "status": "ok", "balanceWei": "0", "balance": "0"}], "observedAt": "2026-12-05T04:00:00Z", "source": "public chain state, latest block per chain"}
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
