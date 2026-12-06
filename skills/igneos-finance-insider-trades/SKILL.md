---
name: igneos-finance-insider-trades
description: "Insider trades from SEC Form 4: Returns the recent insider transactions of a US-listed company with who traded, their role, the date, the type (open-market buy or sell, grant, option exercise, tax withholding), shares, price, value and shares held after, plus totals of open-market buys and sells. Send a ticker such as AAPL. Use it for insider-activity alerts, research and trading signals. Costs 0.01 USDC per call via x402."
---

# Igneos Finance Insider Trades

Insider trades from SEC Form 4: Returns the recent insider transactions of a US-listed company with who traded, their role, the date, the type (open-market buy or sell, grant, option exercise, tax withholding), shares, price, value and shares held after, plus totals of open-market buys and sells. Send a ticker such as AAPL. Use it for insider-activity alerts, research and trading signals. Costs 0.01 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/finance/insider-trades.php

MCP tool: finance_insider_trades

Price: 0.01 USDC (10000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/finance/insider-trades.php?ticker=AAPL"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["ticker"], "properties": {"ticker": {"type": "string", "pattern": "^[A-Za-z][A-Za-z0-9.-]{0,9}$"}}}
```

Output schema:

```json
{"type": "object", "properties": {"ticker": {"type": "string"}, "cik": {"type": "string"}, "company": {"type": "string"}, "filingsRead": {"type": "integer"}, "tradeCount": {"type": "integer"}, "openMarketBuys": {"type": "object", "properties": {"count": {"type": "integer"}, "shares": {"type": "string"}, "valueUsd": {"type": "string"}}, "required": ["count", "shares", "valueUsd"], "additionalProperties": false}, "openMarketSells": {"type": "object", "properties": {"count": {"type": "integer"}, "shares": {"type": "string"}, "valueUsd": {"type": "string"}}, "required": ["count", "shares", "valueUsd"], "additionalProperties": false}, "trades": {"type": "array", "items": {"type": "object", "properties": {"filed": {"type": "string"}, "insider": {"type": "string"}, "role": {"type": "string"}, "date": {"type": "string"}, "code": {"type": "string"}, "type": {"type": "string"}, "acquiredOrDisposed": {"type": "string"}, "shares": {"type": "string"}, "price": {"type": "string"}, "valueUsd": {"type": "string"}, "sharesAfter": {"type": "string"}, "security": {"type": "string"}}, "required": ["filed", "insider", "role", "date", "code", "type", "acquiredOrDisposed", "shares", "price", "valueUsd", "sharesAfter", "security"], "additionalProperties": false}, "maxItems": 30}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["ticker", "cik", "company", "filingsRead", "tradeCount", "openMarketBuys", "openMarketSells", "trades", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"ticker": "AAPL", "cik": "0000320193", "company": "Apple Inc.", "filingsRead": 2, "tradeCount": 3, "openMarketBuys": {"count": 1, "shares": "2000", "valueUsd": "480000"}, "openMarketSells": {"count": 1, "shares": "100000", "valueUsd": "25050000"}, "trades": [{"filed": "2026-12-01", "insider": "Cook Timothy D", "role": "Chief Executive Officer", "date": "2026-11-28", "code": "S", "type": "open-market sale", "acquiredOrDisposed": "disposed", "shares": "100000", "price": "250.5", "valueUsd": "25050000", "sharesAfter": "3200000", "security": "Common Stock"}, {"filed": "2026-12-01", "insider": "Cook Timothy D", "role": "Chief Executive Officer", "date": "2026-11-28", "code": "F", "type": "tax withholding", "acquiredOrDisposed": "disposed", "shares": "50000", "price": "250", "valueUsd": "12500000", "sharesAfter": "3300000", "security": "Common Stock"}, {"filed": "2026-11-20", "insider": "Levinson Arthur", "role": "Chair", "date": "2026-11-18", "code": "P", "type": "open-market purchase", "acquiredOrDisposed": "acquired", "shares": "2000", "price": "240", "valueUsd": "480000", "sharesAfter": "4500000", "security": "Common Stock"}], "observedAt": "2026-12-05T04:00:00Z", "source": "SEC EDGAR Form 4 filings"}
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
