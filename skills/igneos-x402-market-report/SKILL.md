---
name: igneos-x402-market-report
description: "Agent payments market report: One call returns the whole pay-per-call API market, with total sellers, paying buyers and 30-day volume, how concentrated the spend is, a table by category, the top ten services by volume and the ten with the broadest buyer base. Use it for research, investor updates and product decisions. Costs 0.05 USDC per call via x402."
---

# Igneos X402 Market Report

Agent payments market report: One call returns the whole pay-per-call API market, with total sellers, paying buyers and 30-day volume, how concentrated the spend is, a table by category, the top ten services by volume and the ten with the broadest buyer base. Use it for research, investor updates and product decisions. Costs 0.05 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/x402/market-report.php

MCP tool: x402_market_report

Price: 0.05 USDC (50000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/x402/market-report.php"
```

Input schema:

```json
{"type": "object", "properties": {}, "required": [], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"market": {"type": "object", "properties": {"services": {"type": "integer"}, "services_with_a_buyer": {"type": "integer"}, "buyers_30d_sum": {"type": "integer"}, "payments_30d": {"type": "integer"}, "volume_usd_30d": {"type": "string"}, "top_service_share_of_volume_percent": {"type": "string"}, "median_buyers_per_service": {"type": "string"}, "median_lowest_price_usd": {"type": "string"}}, "required": ["services", "services_with_a_buyer", "buyers_30d_sum", "payments_30d", "volume_usd_30d", "top_service_share_of_volume_percent", "median_buyers_per_service", "median_lowest_price_usd"], "additionalProperties": false}, "top_10_share_of_volume_percent": {"type": "string"}, "services_with_no_buyer_percent": {"type": "string"}, "categories": {"type": "array", "items": {"type": "object", "properties": {"category": {"type": "string"}, "services": {"type": "integer"}, "services_with_a_buyer": {"type": "integer"}, "buyers_30d_sum": {"type": "integer"}, "payments_30d": {"type": "integer"}, "volume_usd_30d": {"type": "string"}, "top_service_share_of_volume_percent": {"type": "string"}, "median_buyers_per_service": {"type": "string"}, "median_lowest_price_usd": {"type": "string"}}, "required": ["category", "services", "services_with_a_buyer", "buyers_30d_sum", "payments_30d", "volume_usd_30d", "top_service_share_of_volume_percent", "median_buyers_per_service", "median_lowest_price_usd"], "additionalProperties": false}, "maxItems": 10}, "most_volume": {"type": "array", "items": {"type": "object", "properties": {"name": {"type": "string"}, "url": {"type": "string"}, "category": {"type": "string"}, "about": {"type": "string"}, "lowest_price_usd": {"type": "string"}, "endpoints": {"type": "integer"}, "buyers_30d": {"type": "integer"}, "payments_30d": {"type": "integer"}, "volume_usd_30d": {"type": "string"}, "payable_now": {"type": "string"}, "listing": {"type": "string"}}, "required": ["name", "url", "category", "about", "lowest_price_usd", "endpoints", "buyers_30d", "payments_30d", "volume_usd_30d", "payable_now", "listing"], "additionalProperties": false}, "maxItems": 10}, "broadest_buyer_base": {"type": "array", "items": {"type": "object", "properties": {"name": {"type": "string"}, "url": {"type": "string"}, "category": {"type": "string"}, "about": {"type": "string"}, "lowest_price_usd": {"type": "string"}, "endpoints": {"type": "integer"}, "buyers_30d": {"type": "integer"}, "payments_30d": {"type": "integer"}, "volume_usd_30d": {"type": "string"}, "payable_now": {"type": "string"}, "listing": {"type": "string"}}, "required": ["name", "url", "category", "about", "lowest_price_usd", "endpoints", "buyers_30d", "payments_30d", "volume_usd_30d", "payable_now", "listing"], "additionalProperties": false}, "maxItems": 10}, "note": {"type": "string"}, "data_as_of": {"type": "string"}, "credit": {"type": "string"}, "credit_link": {"type": "string"}, "caveat": {"type": "string"}}, "required": ["market", "top_10_share_of_volume_percent", "services_with_no_buyer_percent", "categories", "most_volume", "broadest_buyer_base", "note", "data_as_of", "credit", "credit_link", "caveat"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"market": {"services": 5, "services_with_a_buyer": 4, "buyers_30d_sum": 367, "payments_30d": 1468, "volume_usd_30d": "2442.90", "top_service_share_of_volume_percent": "98", "median_buyers_per_service": "25", "median_lowest_price_usd": "0.01"}, "top_10_share_of_volume_percent": "100", "services_with_no_buyer_percent": "20", "categories": [{"category": "AI", "services": 1, "services_with_a_buyer": 1, "buyers_30d_sum": 300, "payments_30d": 1200, "volume_usd_30d": "2400.00", "top_service_share_of_volume_percent": "100", "median_buyers_per_service": "300", "median_lowest_price_usd": "0.001"}, {"category": "Finance", "services": 1, "services_with_a_buyer": 1, "buyers_30d_sum": 25, "payments_30d": 100, "volume_usd_30d": "30.00", "top_service_share_of_volume_percent": "100", "median_buyers_per_service": "25", "median_lowest_price_usd": "0.01"}, {"category": "Data", "services": 2, "services_with_a_buyer": 1, "buyers_30d_sum": 40, "payments_30d": 160, "volume_usd_30d": "12.50", "top_service_share_of_volume_percent": "100", "median_buyers_per_service": "20", "median_lowest_price_usd": "0.01"}, {"category": "Verification", "services": 1, "services_with_a_buyer": 1, "buyers_30d_sum": 2, "payments_30d": 8, "volume_usd_30d": "0.40", "top_service_share_of_volume_percent": "100", "median_buyers_per_service": "2", "median_lowest_price_usd": "0.01"}], "most_volume": [{"name": "Model Gateway", "url": "https://svc3.example.com", "category": "AI", "about": "Model Gateway service for agents", "lowest_price_usd": "0.001", "endpoints": 3, "buyers_30d": 300, "payments_30d": 1200, "volume_usd_30d": "2400.00", "payable_now": "yes", "listing": "https://x402-list.com/services/svc-3"}, {"name": "Token Prices", "url": "https://svc4.example.com", "category": "Finance", "about": "Token Prices service for agents", "lowest_price_usd": "0.01", "endpoints": 3, "buyers_30d": 25, "payments_30d": 100, "volume_usd_30d": "30.00", "payable_now": "yes", "listing": "https://x402-list.com/services/svc-4"}, {"name": "City Weather", "url": "https://svc1.example.com", "category": "Data", "about": "Weather forecast by city", "lowest_price_usd": "0.01", "endpoints": 3, "buyers_30d": 40, "payments_30d": 160, "volume_usd_30d": "12.50", "payable_now": "yes", "listing": "https://x402-list.com/services/svc-1"}, {"name": "Wallet Check", "url": "https://svc5.example.com", "category": "Verification", "about": "Wallet Check service for agents", "lowest_price_usd": "0.01", "endpoints": 3, "buyers_30d": 2, "payments_30d": 8, "volume_usd_30d": "0.40", "payable_now": "yes", "listing": "https://x402-list.com/services/svc-5"}, {"name": "Storm Weather Alerts", "url": "https://svc2.example.com", "category": "Data", "about": "Storm Weather Alerts service for agents", "lowest_price_usd": "0.01", "endpoints": 3, "buyers_30d": 0, "payments_30d": 0, "volume_usd_30d": "0.00", "payable_now": "yes", "listing": "https://x402-list.com/services/svc-2"}], "broadest_buyer_base": [{"name": "City Weather", "url": "https://svc1.example.com", "category": "Data", "about": "Weather forecast by city", "lowest_price_usd": "0.01", "endpoints": 3, "buyers_30d": 40, "payments_30d": 160, "volume_usd_30d": "12.50", "payable_now": "yes", "listing": "https://x402-list.com/services/svc-1"}, {"name": "Token Prices", "url": "https://svc4.example.com", "category": "Finance", "about": "Token Prices service for agents", "lowest_price_usd": "0.01", "endpoints": 3, "buyers_30d": 25, "payments_30d": 100, "volume_usd_30d": "30.00", "payable_now": "yes", "listing": "https://x402-list.com/services/svc-4"}], "note": "Broadest buyer base lists services with 20 or more paying wallets where no single wallet is over half of the volume.", "data_as_of": "2026-12-05T03:15:06.949Z", "credit": "Data: x402-list.com (CC BY 4.0)", "credit_link": "https://x402-list.com", "caveat": "Payment figures are a measured floor: only USDC settlements through tracked facilitators over the last 30 days are counted."}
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
