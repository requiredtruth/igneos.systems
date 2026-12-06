---
name: igneos-finance-13f-holdings
description: "13F institutional holdings from SEC EDGAR: Returns the latest 13F-HR of an investment manager with the report period, filing date, total reported value, position count and the 25 largest positions with issuer, class, CUSIP, value, shares, put or call and portfolio weight. Send the manager's ticker such as BRK-B or its SEC CIK. Use it to follow hedge fund and institutional portfolios. Costs 0.01 USDC per call via x402."
---

# Igneos Finance 13F Holdings

13F institutional holdings from SEC EDGAR: Returns the latest 13F-HR of an investment manager with the report period, filing date, total reported value, position count and the 25 largest positions with issuer, class, CUSIP, value, shares, put or call and portfolio weight. Send the manager's ticker such as BRK-B or its SEC CIK. Use it to follow hedge fund and institutional portfolios. Costs 0.01 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/finance/13f-holdings.php

MCP tool: finance_13f_holdings

Price: 0.01 USDC (10000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/finance/13f-holdings.php?filer=BRK-B"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["filer"], "properties": {"filer": {"type": "string", "pattern": "^([A-Za-z][A-Za-z0-9.-]{0,9}|[0-9]{1,10})$"}}}
```

Output schema:

```json
{"type": "object", "properties": {"filer": {"type": "string"}, "cik": {"type": "string"}, "manager": {"type": "string"}, "form": {"type": "string"}, "periodOfReport": {"type": "string"}, "filed": {"type": "string"}, "accessionNumber": {"type": "string"}, "totalValueUsd": {"type": "string"}, "positionCount": {"type": "integer"}, "topPositions": {"type": "array", "items": {"type": "object", "properties": {"issuer": {"type": "string"}, "class": {"type": "string"}, "cusip": {"type": "string"}, "valueUsd": {"type": "string"}, "shares": {"type": "string"}, "shareType": {"type": "string"}, "putCall": {"type": "string"}, "weightPercent": {"type": "string"}}, "required": ["issuer", "class", "cusip", "valueUsd", "shares", "shareType", "putCall", "weightPercent"], "additionalProperties": false}, "maxItems": 25}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["filer", "cik", "manager", "form", "periodOfReport", "filed", "accessionNumber", "totalValueUsd", "positionCount", "topPositions", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"filer": "BRK-B", "cik": "0001067983", "manager": "BERKSHIRE HATHAWAY INC", "form": "13F-HR", "periodOfReport": "2026-09-30", "filed": "2026-11-14", "accessionNumber": "0000950123-26-012345", "totalValueUsd": "131000000000", "positionCount": 3, "topPositions": [{"issuer": "APPLE INC", "class": "COM", "cusip": "037833100", "valueUsd": "61000000000", "shares": "284000000", "shareType": "SH", "putCall": "", "weightPercent": "46.56"}, {"issuer": "AMERICAN EXPRESS CO", "class": "COM", "cusip": "025816109", "valueUsd": "40000000000", "shares": "151610700", "shareType": "SH", "putCall": "", "weightPercent": "30.53"}, {"issuer": "BANK AMER CORP", "class": "COM", "cusip": "060505104", "valueUsd": "30000000000", "shares": "680000000", "shareType": "SH", "putCall": "", "weightPercent": "22.90"}], "observedAt": "2026-12-05T04:00:00Z", "source": "SEC EDGAR Form 13F-HR"}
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
