---
name: igneos-x402-service-search
description: "Paid API search with demand data: Search 1,500 pay-per-call API services by keyword. Returns how many sellers match, how many have paying buyers, 30-day payments and volume, and the top matches with price, endpoints and buyer counts. Use it to find an API your agent can pay for, or to check demand before building one. Costs 0.005 USDC per call via x402."
---

# Igneos X402 Service Search

Paid API search with demand data: Search 1,500 pay-per-call API services by keyword. Returns how many sellers match, how many have paying buyers, 30-day payments and volume, and the top matches with price, endpoints and buyer counts. Use it to find an API your agent can pay for, or to check demand before building one. Costs 0.005 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/x402/service-search.php

MCP tool: x402_service_search

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/x402/service-search.php?q=weather&limit=5"
```

Input schema:

```json
{"type": "object", "properties": {"q": {"type": "string"}, "limit": {"type": "string"}}, "required": ["q"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"query": {"type": "string"}, "demand": {"type": "object", "properties": {"services": {"type": "integer"}, "services_with_a_buyer": {"type": "integer"}, "buyers_30d_sum": {"type": "integer"}, "payments_30d": {"type": "integer"}, "volume_usd_30d": {"type": "string"}, "top_service_share_of_volume_percent": {"type": "string"}, "median_buyers_per_service": {"type": "string"}, "median_lowest_price_usd": {"type": "string"}}, "required": ["services", "services_with_a_buyer", "buyers_30d_sum", "payments_30d", "volume_usd_30d", "top_service_share_of_volume_percent", "median_buyers_per_service", "median_lowest_price_usd"], "additionalProperties": false}, "results": {"type": "array", "items": {"type": "object", "properties": {"name": {"type": "string"}, "url": {"type": "string"}, "category": {"type": "string"}, "about": {"type": "string"}, "lowest_price_usd": {"type": "string"}, "endpoints": {"type": "integer"}, "buyers_30d": {"type": "integer"}, "payments_30d": {"type": "integer"}, "volume_usd_30d": {"type": "string"}, "payable_now": {"type": "string"}, "listing": {"type": "string"}}, "required": ["name", "url", "category", "about", "lowest_price_usd", "endpoints", "buyers_30d", "payments_30d", "volume_usd_30d", "payable_now", "listing"], "additionalProperties": false}, "maxItems": 10}, "data_as_of": {"type": "string"}, "credit": {"type": "string"}, "credit_link": {"type": "string"}, "caveat": {"type": "string"}}, "required": ["query", "demand", "results", "data_as_of", "credit", "credit_link", "caveat"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"query": "weather", "demand": {"services": 2, "services_with_a_buyer": 1, "buyers_30d_sum": 40, "payments_30d": 160, "volume_usd_30d": "12.50", "top_service_share_of_volume_percent": "100", "median_buyers_per_service": "20", "median_lowest_price_usd": "0.01"}, "results": [{"name": "City Weather", "url": "https://svc1.example.com", "category": "Data", "about": "Weather forecast by city", "lowest_price_usd": "0.01", "endpoints": 3, "buyers_30d": 40, "payments_30d": 160, "volume_usd_30d": "12.50", "payable_now": "yes", "listing": "https://x402-list.com/services/svc-1"}, {"name": "Storm Weather Alerts", "url": "https://svc2.example.com", "category": "Data", "about": "Storm Weather Alerts service for agents", "lowest_price_usd": "0.01", "endpoints": 3, "buyers_30d": 0, "payments_30d": 0, "volume_usd_30d": "0.00", "payable_now": "yes", "listing": "https://x402-list.com/services/svc-2"}], "data_as_of": "2026-12-05T03:15:06.949Z", "credit": "Data: x402-list.com (CC BY 4.0)", "credit_link": "https://x402-list.com", "caveat": "Payment figures are a measured floor: only USDC settlements through tracked facilitators over the last 30 days are counted."}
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
