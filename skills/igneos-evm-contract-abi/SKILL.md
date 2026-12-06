---
name: igneos-evm-contract-abi
description: "Contract ABI lookup: Returns the verified ABI of an EVM smart contract with its contract name, compiler version, match type, and every function and event signature, from the Sourcify verification repository. Send a chain (Ethereum, Base, Polygon, Arbitrum, OP, BNB, Avalanche, Linea, Scroll or Gnosis) and a contract address. Use it to call or decode contracts from agents and bots. Costs 0.003 USDC per call via x402."
---

# Igneos Evm Contract Abi

Contract ABI lookup: Returns the verified ABI of an EVM smart contract with its contract name, compiler version, match type, and every function and event signature, from the Sourcify verification repository. Send a chain (Ethereum, Base, Polygon, Arbitrum, OP, BNB, Avalanche, Linea, Scroll or Gnosis) and a contract address. Use it to call or decode contracts from agents and bots. Costs 0.003 USDC per call via x402.

## Data source and freshness

Base chain observations for state reads, or calculations from the supplied inputs for fee budgets. See returned block and timestamp fields where supplied.

## Request

GET https://igneos.systems/api/v1/evm/contract-abi.php

MCP tool: evm_contract_abi

Price: 0.003 USDC (3000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/evm/contract-abi.php?chain=ethereum&address=0x43506849D7C04F9138D1A2050bbF3A0c054402dd"
```

Input schema:

```json
{"type": "object", "properties": {"chain": {"type": "string", "enum": ["arbitrum", "avalanche", "base", "bsc", "ethereum", "gnosis", "linea", "optimism", "polygon", "scroll"]}, "address": {"type": "string", "pattern": "^0x[0-9a-fA-F]{40}$"}}, "required": ["chain", "address"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"chain": {"type": "string"}, "chainId": {"type": "string"}, "address": {"type": "string"}, "observedAt": {"type": "string"}, "source": {"type": "string"}, "verified": {"type": "boolean"}, "match": {"type": "string"}, "contractName": {"type": "string"}, "compilerVersion": {"type": "string"}, "language": {"type": "string"}, "functionCount": {"type": "integer"}, "eventCount": {"type": "integer"}, "functions": {"type": "array", "items": {"type": "string"}, "maxItems": 150}, "events": {"type": "array", "items": {"type": "string"}, "maxItems": 60}, "abiJson": {"type": "string"}}, "required": ["chain", "chainId", "address", "observedAt", "source", "verified", "match", "contractName", "compilerVersion", "language", "functionCount", "eventCount", "functions", "events", "abiJson"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"chain": "ethereum", "chainId": "1", "address": "0x43506849D7C04F9138D1A2050bbF3A0c054402dd", "observedAt": "2026-12-05T04:00:00Z", "source": "Sourcify verified contracts", "verified": true, "match": "exact_match", "contractName": "ExampleToken", "compilerVersion": "0.8.24+commit.e11b9ed9", "language": "Solidity", "functionCount": 2, "eventCount": 1, "functions": ["submit((address,uint96)[])", "transfer(address,uint256)"], "events": ["Transfer(address,address,uint256)"], "abiJson": "[{\"inputs\":[{\"name\":\"to\",\"type\":\"address\"},{\"name\":\"amount\",\"type\":\"uint256\"}],\"name\":\"transfer\",\"outputs\":[{\"name\":\"\",\"type\":\"bool\"}],\"stateMutability\":\"nonpayable\",\"type\":\"function\"},{\"inputs\":[{\"components\":[{\"name\":\"a\",\"type\":\"address\"},{\"name\":\"n\",\"type\":\"uint96\"}],\"name\":\"orders\",\"type\":\"tuple[]\"}],\"name\":\"submit\",\"outputs\":[],\"stateMutability\":\"nonpayable\",\"type\":\"function\"},{\"anonymous\":false,\"inputs\":[{\"indexed\":true,\"name\":\"from\",\"type\":\"address\"},{\"indexed\":true,\"name\":\"to\",\"type\":\"address\"},{\"indexed\":false,\"name\":\"value\",\"type\":\"uint256\"}],\"name\":\"Transfer\",\"type\":\"event\"},{\"inputs\":[],\"stateMutability\":\"nonpayable\",\"type\":\"constructor\"}]"}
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
