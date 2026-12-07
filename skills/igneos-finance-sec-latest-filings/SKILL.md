---
name: igneos-finance-sec-latest-filings
description: "Latest SEC EDGAR filings across all companies: Returns the newest 8-K material events with item codes, Form 4 insider filings with issuer and reporting owner, or another form type, each with company, CIK, accession, acceptance time and filing link. Send form (8-K, 4, 10-K, 10-Q, S-1, 6-K, SC 13D and others) and optionally limit up to 40. Use it for event-driven alerts. Costs 0.005 USDC per call via x402."
---

# Igneos Finance Sec Latest Filings

Latest SEC EDGAR filings across all companies: Returns the newest 8-K material events with item codes, Form 4 insider filings with issuer and reporting owner, or another form type, each with company, CIK, accession, acceptance time and filing link. Send form (8-K, 4, 10-K, 10-Q, S-1, 6-K, SC 13D and others) and optionally limit up to 40. Use it for event-driven alerts. Costs 0.005 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/finance/sec-latest-filings.php

MCP tool: finance_sec_latest_filings

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/finance/sec-latest-filings.php?form=8-K"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["form"], "properties": {"form": {"type": "string", "enum": ["8-K", "4", "10-K", "10-Q", "S-1", "6-K", "SC 13D", "SC 13G", "13F-HR", "DEF 14A", "424B4", "D"]}, "limit": {"type": "string", "pattern": "^([1-9]|[1-3][0-9]|40)$"}}}
```

Output schema:

```json
{"type": "object", "properties": {"form": {"type": "string"}, "count": {"type": "integer"}, "filings": {"type": "array", "items": {"type": "object", "properties": {"form": {"type": "string"}, "company": {"type": "string"}, "cik": {"type": "string"}, "reportingOwner": {"type": "string"}, "reportingOwnerCik": {"type": "string"}, "accession": {"type": "string"}, "filed": {"type": "string"}, "accepted": {"type": "string"}, "items": {"type": "array", "items": {"type": "string"}, "maxItems": 12}, "indexUrl": {"type": "string"}}, "required": ["form", "company", "cik", "reportingOwner", "reportingOwnerCik", "accession", "filed", "accepted", "items", "indexUrl"], "additionalProperties": false}, "maxItems": 40}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["form", "count", "filings", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"form": "8-K", "count": 2, "filings": [{"form": "8-K", "company": "Apple Inc.", "cik": "0000320193", "reportingOwner": "", "reportingOwnerCik": "", "accession": "0000320193-26-000101", "filed": "2026-12-04", "accepted": "2026-12-04T16:30:12-05:00", "items": ["2.02", "9.01"], "indexUrl": "https://www.sec.gov/Archives/edgar/data/320193/000032019326000101/0000320193-26-000101-index.htm"}, {"form": "8-K", "company": "Example Holdings Corp", "cik": "0001234567", "reportingOwner": "", "reportingOwnerCik": "", "accession": "0001234567-26-000042", "filed": "2026-12-04", "accepted": "2026-12-04T16:05:00-05:00", "items": ["5.02"], "indexUrl": "https://www.sec.gov/Archives/edgar/data/1234567/000123456726000042/0001234567-26-000042-index.htm"}], "observedAt": "2026-12-05T04:00:00Z", "source": "SEC EDGAR latest filings feed"}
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
