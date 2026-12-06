---
name: igneos-evm-gas-price
description: "EVM gas price tracker: Returns the next-block base fee, slow, standard and fast priority fees with max fee suggestions in gwei, the legacy gas price, the base fee trend over 20 blocks and the cost of a transfer, an ERC-20 transfer and a swap, read from chain state. Send network: ethereum, base, arbitrum, optimism, polygon, bsc, avalanche, linea, scroll, unichain, gnosis, sonic or all. Use it to time transactions. Costs 0.003 USDC per call via x402."
---

# Igneos Evm Gas Price

EVM gas price tracker: Returns the next-block base fee, slow, standard and fast priority fees with max fee suggestions in gwei, the legacy gas price, the base fee trend over 20 blocks and the cost of a transfer, an ERC-20 transfer and a swap, read from chain state. Send network: ethereum, base, arbitrum, optimism, polygon, bsc, avalanche, linea, scroll, unichain, gnosis, sonic or all. Use it to time transactions. Costs 0.003 USDC per call via x402.

## Data source and freshness

Base chain observations for state reads, or calculations from the supplied inputs for fee budgets. See returned block and timestamp fields where supplied.

## Request

GET https://igneos.systems/api/v1/evm/gas-price.php

MCP tool: evm_gas_price

Price: 0.003 USDC (3000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/evm/gas-price.php?network=base"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["network"], "properties": {"network": {"type": "string", "enum": ["arbitrum", "avalanche", "base", "bsc", "ethereum", "gnosis", "linea", "optimism", "polygon", "scroll", "sonic", "unichain", "all"]}}}
```

Output schema:

```json
{"type": "object", "properties": {"network": {"type": "string"}, "chains": {"type": "array", "items": {"type": "object", "properties": {"network": {"type": "string"}, "chainId": {"type": "string"}, "symbol": {"type": "string"}, "status": {"type": "string"}, "blockNumber": {"type": "integer"}, "baseFeeGwei": {"type": "string"}, "baseFeeChangePercent": {"type": "string"}, "gasPriceGwei": {"type": "string"}, "tiers": {"type": "object", "properties": {"slow": {"type": "object", "properties": {"priorityFeeGwei": {"type": "string"}, "maxFeeGwei": {"type": "string"}, "expectedFeeGwei": {"type": "string"}}, "required": ["priorityFeeGwei", "maxFeeGwei", "expectedFeeGwei"], "additionalProperties": false}, "standard": {"type": "object", "properties": {"priorityFeeGwei": {"type": "string"}, "maxFeeGwei": {"type": "string"}, "expectedFeeGwei": {"type": "string"}}, "required": ["priorityFeeGwei", "maxFeeGwei", "expectedFeeGwei"], "additionalProperties": false}, "fast": {"type": "object", "properties": {"priorityFeeGwei": {"type": "string"}, "maxFeeGwei": {"type": "string"}, "expectedFeeGwei": {"type": "string"}}, "required": ["priorityFeeGwei", "maxFeeGwei", "expectedFeeGwei"], "additionalProperties": false}}, "required": ["slow", "standard", "fast"], "additionalProperties": false}, "costs": {"type": "object", "properties": {"nativeTransfer": {"type": "string"}, "erc20Transfer": {"type": "string"}, "uniswapSwap": {"type": "string"}}, "required": ["nativeTransfer", "erc20Transfer", "uniswapSwap"], "additionalProperties": false}, "costsIncludeL1DataFee": {"type": "boolean"}}, "required": ["network", "chainId", "symbol", "status", "blockNumber", "baseFeeGwei", "baseFeeChangePercent", "gasPriceGwei", "tiers", "costs", "costsIncludeL1DataFee"], "additionalProperties": false}, "maxItems": 12}, "chainsUnavailable": {"type": "array", "items": {"type": "string", "enum": ["arbitrum", "avalanche", "base", "bsc", "ethereum", "gnosis", "linea", "optimism", "polygon", "scroll", "sonic", "unichain"]}, "maxItems": 12}, "lowestGweiChain": {"type": "string"}, "observedAt": {"type": "string"}, "source": {"type": "string"}, "note": {"type": "string"}}, "required": ["network", "chains", "chainsUnavailable", "lowestGweiChain", "observedAt", "source", "note"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"network": "base", "chains": [{"network": "base", "chainId": "8453", "symbol": "ETH", "status": "ok", "blockNumber": 23000019, "baseFeeGwei": "0.006", "baseFeeChangePercent": "20.00", "gasPriceGwei": "0.007", "tiers": {"slow": {"priorityFeeGwei": "0.0011", "maxFeeGwei": "0.0071", "expectedFeeGwei": "0.0071"}, "standard": {"priorityFeeGwei": "0.0022", "maxFeeGwei": "0.0142", "expectedFeeGwei": "0.0082"}, "fast": {"priorityFeeGwei": "0.011", "maxFeeGwei": "0.023", "expectedFeeGwei": "0.017"}}, "costs": {"nativeTransfer": "0.0000001722", "erc20Transfer": "0.000000533", "uniswapSwap": "0.000001476"}, "costsIncludeL1DataFee": false}], "chainsUnavailable": [], "lowestGweiChain": "base", "observedAt": "2026-12-05T04:00:00Z", "source": "public chain state: eth_feeHistory (20 blocks, 10/50/90th percentile tips) and eth_gasPrice", "note": "maxFee = base fee x2 + tip (slow: x1). Rollup costs exclude the separate L1 data fee."}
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
