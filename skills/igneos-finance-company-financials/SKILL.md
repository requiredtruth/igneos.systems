---
name: igneos-finance-company-financials
description: "Company financials from SEC filings: Returns a US-listed company's revenue, net income, diluted EPS and operating cash flow for the last fiscal year and the last quarter, plus total assets, liabilities, equity, cash and shares outstanding, with period end and filing dates, straight from its SEC filings. Send a ticker such as AAPL. Use it for earnings research, screening and agent finance tools. Costs 0.005 USDC per call via x402."
---

# Igneos Finance Company Financials

Company financials from SEC filings: Returns a US-listed company's revenue, net income, diluted EPS and operating cash flow for the last fiscal year and the last quarter, plus total assets, liabilities, equity, cash and shares outstanding, with period end and filing dates, straight from its SEC filings. Send a ticker such as AAPL. Use it for earnings research, screening and agent finance tools. Costs 0.005 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/finance/company-financials.php

MCP tool: finance_company_financials

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/finance/company-financials.php?ticker=AAPL"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["ticker"], "properties": {"ticker": {"type": "string", "pattern": "^[A-Za-z][A-Za-z0-9.-]{0,9}$"}}}
```

Output schema:

```json
{"type": "object", "properties": {"ticker": {"type": "string"}, "cik": {"type": "string"}, "company": {"type": "string"}, "currency": {"type": "string"}, "lastFiscalYear": {"type": "object", "properties": {"revenue": {"type": "string"}, "netIncome": {"type": "string"}, "epsDiluted": {"type": "string"}, "operatingCashFlow": {"type": "string"}, "periodEnd": {"type": "string"}, "fiscalYear": {"type": "string"}, "fiscalPeriod": {"type": "string"}, "form": {"type": "string"}, "filed": {"type": "string"}}, "required": ["revenue", "netIncome", "epsDiluted", "operatingCashFlow", "periodEnd", "fiscalYear", "fiscalPeriod", "form", "filed"], "additionalProperties": false}, "lastQuarter": {"type": "object", "properties": {"revenue": {"type": "string"}, "netIncome": {"type": "string"}, "epsDiluted": {"type": "string"}, "operatingCashFlow": {"type": "string"}, "periodEnd": {"type": "string"}, "fiscalYear": {"type": "string"}, "fiscalPeriod": {"type": "string"}, "form": {"type": "string"}, "filed": {"type": "string"}}, "required": ["revenue", "netIncome", "epsDiluted", "operatingCashFlow", "periodEnd", "fiscalYear", "fiscalPeriod", "form", "filed"], "additionalProperties": false}, "balanceSheet": {"type": "object", "properties": {"totalAssets": {"type": "string"}, "totalLiabilities": {"type": "string"}, "equity": {"type": "string"}, "cash": {"type": "string"}, "asOf": {"type": "string"}}, "required": ["totalAssets", "totalLiabilities", "equity", "cash", "asOf"], "additionalProperties": false}, "sharesOutstanding": {"type": "string"}, "sharesAsOf": {"type": "string"}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["ticker", "cik", "company", "currency", "lastFiscalYear", "lastQuarter", "balanceSheet", "sharesOutstanding", "sharesAsOf", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"ticker": "AAPL", "cik": "0000320193", "company": "Apple Inc.", "currency": "USD", "lastFiscalYear": {"revenue": "416161000000", "netIncome": "112010000000", "epsDiluted": "7.46", "operatingCashFlow": "", "periodEnd": "2025-09-27", "fiscalYear": "2025", "fiscalPeriod": "FY", "form": "10-K", "filed": "2025-10-31"}, "lastQuarter": {"revenue": "94036000000", "netIncome": "23434000000", "epsDiluted": "1.57", "operatingCashFlow": "", "periodEnd": "2025-06-28", "fiscalYear": "2025", "fiscalPeriod": "Q3", "form": "10-Q", "filed": "2025-08-01"}, "balanceSheet": {"totalAssets": "359241000000", "totalLiabilities": "285508000000", "equity": "73733000000", "cash": "", "asOf": "2025-09-27"}, "sharesOutstanding": "14840390000", "sharesAsOf": "2026-10-17", "observedAt": "2026-12-05T04:00:00Z", "source": "SEC EDGAR XBRL company facts"}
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
