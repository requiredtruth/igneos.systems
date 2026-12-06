---
name: igneos-calendar-public-holidays
description: "Public holidays by country: Returns the official public holidays of a country for a year with date, weekday, local and English name, nationwide or regional, and type, plus whether today is a holiday and the next upcoming one. Send a two-letter country code such as US, GB or DE, and optionally a year. Use it for scheduling, payroll and delivery estimates. Costs 0.002 USDC per call via x402."
---

# Igneos Calendar Public Holidays

Public holidays by country: Returns the official public holidays of a country for a year with date, weekday, local and English name, nationwide or regional, and type, plus whether today is a holiday and the next upcoming one. Send a two-letter country code such as US, GB or DE, and optionally a year. Use it for scheduling, payroll and delivery estimates. Costs 0.002 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/calendar/public-holidays.php

MCP tool: calendar_public_holidays

Price: 0.002 USDC (2000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/calendar/public-holidays.php?country=US&year=2026"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["country"], "properties": {"country": {"type": "string", "pattern": "^[A-Za-z]{2}$"}, "year": {"type": "string", "pattern": "^20[0-9]{2}$", "default": "current year"}}}
```

Output schema:

```json
{"type": "object", "properties": {"country": {"type": "string"}, "year": {"type": "string"}, "count": {"type": "integer"}, "nationwideCount": {"type": "integer"}, "isHolidayToday": {"type": "boolean"}, "nextHoliday": {"type": "object", "properties": {"date": {"type": "string"}, "name": {"type": "string"}, "daysUntil": {"type": "string"}}, "required": ["date", "name", "daysUntil"], "additionalProperties": false}, "holidays": {"type": "array", "items": {"type": "object", "properties": {"date": {"type": "string"}, "weekday": {"type": "string"}, "localName": {"type": "string"}, "name": {"type": "string"}, "nationwide": {"type": "boolean"}, "regions": {"type": "string"}, "types": {"type": "string"}}, "required": ["date", "weekday", "localName", "name", "nationwide", "regions", "types"], "additionalProperties": false}, "maxItems": 60}, "today": {"type": "string"}, "source": {"type": "string"}}, "required": ["country", "year", "count", "nationwideCount", "isHolidayToday", "nextHoliday", "holidays", "today", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"country": "US", "year": "2026", "count": 4, "nationwideCount": 3, "isHolidayToday": false, "nextHoliday": {"date": "2026-12-25", "name": "Christmas Day", "daysUntil": "20"}, "holidays": [{"date": "2026-01-01", "weekday": "Thursday", "localName": "New Year's Day", "name": "New Year's Day", "nationwide": true, "regions": "", "types": "Public"}, {"date": "2026-03-31", "weekday": "Tuesday", "localName": "César Chávez Day", "name": "César Chávez Day", "nationwide": false, "regions": "US-CA,US-TX", "types": "Optional"}, {"date": "2026-11-26", "weekday": "Thursday", "localName": "Thanksgiving Day", "name": "Thanksgiving Day", "nationwide": true, "regions": "", "types": "Public"}, {"date": "2026-12-25", "weekday": "Friday", "localName": "Christmas Day", "name": "Christmas Day", "nationwide": true, "regions": "", "types": "Public"}], "today": "2026-12-05", "source": "Nager.Date public holiday data"}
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
