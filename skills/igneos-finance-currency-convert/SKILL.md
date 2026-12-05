---
name: igneos-finance-currency-convert
description: "Currency converter: Send an amount with a from and to currency, such as 100 USD to EUR, and get the converted amount, the rate used and its date. Covers 31 currencies using the ECB euro reference rates, which the ECB publishes free of charge at www.ecb.europa.eu. For information, not for transactions. Costs 0.002 USDC per call via x402."
---

# Igneos Finance Currency Convert

Currency converter: Send an amount with a from and to currency, such as 100 USD to EUR, and get the converted amount, the rate used and its date. Covers 31 currencies using the ECB euro reference rates, which the ECB publishes free of charge at www.ecb.europa.eu. For information, not for transactions. Costs 0.002 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/finance/currency-convert.php

MCP tool: finance_currency_convert

Price: 0.002 USDC (2000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/finance/currency-convert.php?from=USD&to=EUR&amount=100"
```

Input schema:

```json
{"type": "object", "properties": {"from": {"type": "string"}, "to": {"type": "string"}, "amount": {"type": "string"}}, "required": ["from", "to", "amount"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"from": {"type": "string"}, "to": {"type": "string"}, "amount": {"type": "string"}, "rate": {"type": "string"}, "converted": {"type": "string"}, "date": {"type": "string"}, "method": {"type": "string"}, "notice": {"type": "string"}}, "required": ["from", "to", "amount", "rate", "converted", "date", "method", "notice"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"from": "USD", "to": "EUR", "amount": "100", "rate": "0.952381", "converted": "95.24", "date": "2026-12-04", "method": "Calculated by Igneos from the unchanged ECB euro reference rates", "notice": "Source: ECB euro foreign exchange reference rates. The ECB publishes these rates free of charge at www.ecb.europa.eu. Reference rates are for information only, not for transactions."}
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
