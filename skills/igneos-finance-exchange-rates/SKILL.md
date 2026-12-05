---
name: igneos-finance-exchange-rates
description: "Currency exchange rates: Send a base currency such as USD, EUR, GBP or JPY and get the latest daily rates for 30 other currencies with the rate date. Built on the ECB euro reference rates, which the ECB publishes free of charge at www.ecb.europa.eu. Use it for invoices, pricing, travel budgets and reports. For information, not for transactions. Costs 0.002 USDC per call via x402."
---

# Igneos Finance Exchange Rates

Currency exchange rates: Send a base currency such as USD, EUR, GBP or JPY and get the latest daily rates for 30 other currencies with the rate date. Built on the ECB euro reference rates, which the ECB publishes free of charge at www.ecb.europa.eu. Use it for invoices, pricing, travel budgets and reports. For information, not for transactions. Costs 0.002 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/finance/exchange-rates.php

MCP tool: finance_exchange_rates

Price: 0.002 USDC (2000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/finance/exchange-rates.php?base=USD"
```

Input schema:

```json
{"type": "object", "properties": {"base": {"type": "string"}}, "required": ["base"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"base": {"type": "string"}, "date": {"type": "string"}, "rates": {"type": "object", "additionalProperties": {"type": "string"}}, "ecb_reference_rate_per_eur": {"type": "string"}, "method": {"type": "string"}, "notice": {"type": "string"}}, "required": ["base", "date", "rates", "ecb_reference_rate_per_eur", "method", "notice"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"base": "USD", "date": "2026-12-04", "rates": {"AUD": "1.52381", "BGN": "1.862667", "CAD": "1.4", "CHF": "0.895238", "CZK": "23.809524", "DKK": "7.104762", "EUR": "0.952381", "GBP": "0.8", "HUF": "380.952381", "JPY": "152.380952", "NOK": "10.952381", "PLN": "4.095238", "RON": "4.733333", "SEK": "10.47619"}, "ecb_reference_rate_per_eur": "1.0500", "method": "Cross rates calculated by Igneos from the unchanged ECB euro reference rates", "notice": "Source: ECB euro foreign exchange reference rates. The ECB publishes these rates free of charge at www.ecb.europa.eu. Reference rates are for information only, not for transactions."}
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
