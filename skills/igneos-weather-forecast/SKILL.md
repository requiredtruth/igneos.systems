---
name: igneos-weather-forecast
description: "Weather forecast: Current conditions, an hour-by-hour forecast for the next 24 hours and a seven-day outlook with temperature range, precipitation and conditions, for any place on Earth. Send a city name with an optional two-letter country code, or a latitude and longitude. Data from MET Norway. Costs 0.002 USDC per call via x402."
---

# Igneos Weather Forecast

Weather forecast: Current conditions, an hour-by-hour forecast for the next 24 hours and a seven-day outlook with temperature range, precipitation and conditions, for any place on Earth. Send a city name with an optional two-letter country code, or a latitude and longitude. Data from MET Norway. Costs 0.002 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/weather/forecast.php

MCP tool: weather_forecast

Price: 0.002 USDC (2000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/weather/forecast.php?latitude=48.8500&longitude=2.3500"
```

Input schema:

```json
{"type": "object", "properties": {"city": {"type": "string"}, "country": {"type": "string"}, "latitude": {"type": "string"}, "longitude": {"type": "string"}}, "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"latitude": {"type": "string"}, "longitude": {"type": "string"}, "current": {"type": "object", "properties": {"time": {"type": "string"}, "temperature_c": {"type": "number"}, "temperature_f": {"type": "number"}, "condition": {"type": "string"}, "wind_speed_ms": {"type": "number"}, "wind_from_degrees": {"type": "number"}, "humidity_percent": {"type": "number"}, "pressure_hpa": {"type": "number"}, "cloud_cover_percent": {"type": "number"}}, "required": ["time", "temperature_c", "temperature_f", "condition", "wind_speed_ms", "wind_from_degrees", "humidity_percent", "pressure_hpa", "cloud_cover_percent"], "additionalProperties": false}, "next_hours": {"type": "array", "items": {"type": "object", "properties": {"time": {"type": "string"}, "temperature_c": {"type": "number"}, "condition": {"type": "string"}, "precipitation_mm": {"type": "string"}, "wind_speed_ms": {"type": "number"}}, "required": ["time", "temperature_c", "condition", "precipitation_mm", "wind_speed_ms"], "additionalProperties": false}, "maxItems": 24}, "daily_utc": {"type": "array", "items": {"type": "object", "properties": {"date": {"type": "string"}, "sample_min_c": {"type": "number"}, "sample_max_c": {"type": "number"}, "samples": {"type": "integer"}, "precipitation_mm": {"type": "string"}, "condition": {"type": "string"}}, "required": ["date", "sample_min_c", "sample_max_c", "samples", "precipitation_mm", "condition"], "additionalProperties": false}, "maxItems": 7}, "forecast_updated": {"type": "string"}, "credit": {"type": "string"}}, "required": ["latitude", "longitude", "current", "next_hours", "daily_utc", "forecast_updated", "credit"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"current": {"time": "2026-12-05T04:00:00Z", "temperature_c": 10, "temperature_f": 50.0, "condition": "light rain showers", "wind_speed_ms": 3, "wind_from_degrees": 220.0, "humidity_percent": 60, "pressure_hpa": 1012.3, "cloud_cover_percent": 75.0}, "next_hours": [{"time": "2026-12-05T05:00:00Z", "temperature_c": 11, "condition": "partly cloudy", "precipitation_mm": "0.2", "wind_speed_ms": 3}], "daily_utc": [{"date": "2026-12-05", "sample_min_c": 10, "sample_max_c": 14, "samples": 20, "precipitation_mm": "4.0", "condition": "light rain showers"}], "forecast_updated": "2026-12-05T04:00:00Z", "credit": "Based on data from MET Norway (NLOD 2.0 / CC BY 4.0).", "latitude": "48.8500", "longitude": "2.3500"}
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
