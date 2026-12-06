---
name: igneos-finance-sec-filings
description: "SEC EDGAR filings by ticker: Returns a company's latest filings with form type, filing and report dates, document description, 8-K item codes and links to the filing index and main document on sec.gov. Send a ticker such as AAPL or a CIK, optionally form (10-K, 10-Q, 8-K, 4, S-1) and limit up to 20. Use it to track company disclosures. Costs 0.005 USDC per call via x402."
---

# Igneos Finance Sec Filings

SEC EDGAR filings by ticker: Returns a company's latest filings with form type, filing and report dates, document description, 8-K item codes and links to the filing index and main document on sec.gov. Send a ticker such as AAPL or a CIK, optionally form (10-K, 10-Q, 8-K, 4, S-1) and limit up to 20. Use it to track company disclosures. Costs 0.005 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/finance/sec-filings.php

MCP tool: finance_sec_filings

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/finance/sec-filings.php?filer=AAPL"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["filer"], "properties": {"filer": {"type": "string", "pattern": "^([A-Za-z][A-Za-z0-9.-]{0,9}|[0-9]{1,10})$"}, "form": {"type": "string", "pattern": "^[A-Za-z0-9][A-Za-z0-9/ -]{0,14}$"}, "limit": {"type": "string", "pattern": "^([1-9]|1[0-9]|20)$"}}}
```

Output schema:

```json
{"type": "object", "properties": {"filer": {"type": "string"}, "cik": {"type": "string"}, "company": {"type": "string"}, "tickers": {"type": "array", "items": {"type": "string"}, "maxItems": 5}, "form": {"type": "string"}, "count": {"type": "integer"}, "filings": {"type": "array", "items": {"type": "object", "properties": {"form": {"type": "string"}, "filed": {"type": "string"}, "reportDate": {"type": "string"}, "accepted": {"type": "string"}, "description": {"type": "string"}, "items": {"type": "array", "items": {"type": "string"}, "maxItems": 12}, "accessionNumber": {"type": "string"}, "indexUrl": {"type": "string"}, "documentUrl": {"type": "string"}}, "required": ["form", "filed", "reportDate", "accepted", "description", "items", "accessionNumber", "indexUrl", "documentUrl"], "additionalProperties": false}, "maxItems": 20}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["filer", "cik", "company", "tickers", "form", "count", "filings", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"filer": "AAPL", "cik": "0000320193", "company": "Apple Inc.", "tickers": ["AAPL"], "form": "ALL", "count": 5, "filings": [{"form": "8-K", "filed": "2026-11-28", "reportDate": "2026-11-27", "accepted": "2026-11-28T16:30:12.000Z", "description": "8-K", "items": ["5.02", "9.01"], "accessionNumber": "0000320193-26-000101", "indexUrl": "https://www.sec.gov/Archives/edgar/data/320193/000032019326000101/0000320193-26-000101-index.htm", "documentUrl": "https://www.sec.gov/Archives/edgar/data/320193/000032019326000101/aapl-20261127.htm"}, {"form": "4", "filed": "2026-11-20", "reportDate": "2026-11-18", "accepted": "2026-11-20T18:01:00.000Z", "description": "FORM 4", "items": [], "accessionNumber": "0001140361-26-000202", "indexUrl": "https://www.sec.gov/Archives/edgar/data/320193/000114036126000202/0001140361-26-000202-index.htm", "documentUrl": ""}, {"form": "10-K", "filed": "2026-10-31", "reportDate": "2026-09-26", "accepted": "2026-10-31T06:01:36.000Z", "description": "10-K", "items": [], "accessionNumber": "0000320193-26-000090", "indexUrl": "https://www.sec.gov/Archives/edgar/data/320193/000032019326000090/0000320193-26-000090-index.htm", "documentUrl": "https://www.sec.gov/Archives/edgar/data/320193/000032019326000090/aapl-20260926.htm"}, {"form": "8-K", "filed": "2026-10-30", "reportDate": "2026-10-30", "accepted": "2026-10-30T16:31:00.000Z", "description": "8-K", "items": ["2.02", "9.01"], "accessionNumber": "0000320193-26-000080", "indexUrl": "https://www.sec.gov/Archives/edgar/data/320193/000032019326000080/0000320193-26-000080-index.htm", "documentUrl": "https://www.sec.gov/Archives/edgar/data/320193/000032019326000080/aapl-20261030.htm"}, {"form": "10-Q", "filed": "2026-08-01", "reportDate": "2026-06-27", "accepted": "2026-08-01T06:02:00.000Z", "description": "10-Q", "items": [], "accessionNumber": "0000320193-26-000070", "indexUrl": "https://www.sec.gov/Archives/edgar/data/320193/000032019326000070/0000320193-26-000070-index.htm", "documentUrl": "https://www.sec.gov/Archives/edgar/data/320193/000032019326000070/aapl-20260627.htm"}], "observedAt": "2026-12-05T04:00:00Z", "source": "SEC EDGAR submissions index"}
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
