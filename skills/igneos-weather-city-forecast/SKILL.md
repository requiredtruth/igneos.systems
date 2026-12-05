---
name: igneos-weather-city-forecast
description: "Weather forecast by city: Send a city name such as Paris, Tokyo or Portland, OR and get current temperature in C and F, conditions, wind, humidity and pressure, the next six hours and a three-day outlook. Covers 34,000 cities worldwide with data from MET Norway. Add a two-letter country code to pick between cities that share a name. Costs 0.002 USDC per call via x402."
---

# Igneos Weather City Forecast

Weather forecast by city: Send a city name such as Paris, Tokyo or Portland, OR and get current temperature in C and F, conditions, wind, humidity and pressure, the next six hours and a three-day outlook. Covers 34,000 cities worldwide with data from MET Norway. Add a two-letter country code to pick between cities that share a name. Costs 0.002 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/weather/city-forecast.php

MCP tool: weather_city_forecast

Price: 0.002 USDC (2000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/weather/city-forecast.php?city=Paris&country=FR"
```

Input schema:

```json
{"type": "object", "properties": {"city": {"type": "string"}, "country": {"type": "string"}}, "required": ["city"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"place": {"type": "object", "properties": {"name": {"type": "string"}, "country": {"type": "string"}, "country_name": {"type": "string"}, "region_code": {"type": "string"}, "latitude": {"type": "string"}, "longitude": {"type": "string"}, "timezone": {"type": "string"}, "population": {"type": "integer"}}, "required": ["name", "country", "country_name", "region_code", "latitude", "longitude", "timezone", "population"], "additionalProperties": false}, "current": {"type": "object", "properties": {"time": {"type": "string"}, "temperature_c": {"type": "string"}, "temperature_f": {"type": "string"}, "condition": {"type": "string"}, "wind_speed_ms": {"type": "string"}, "wind_from_degrees": {"type": "string"}, "humidity_percent": {"type": "string"}, "pressure_hpa": {"type": "string"}, "cloud_cover_percent": {"type": "string"}}, "required": ["time", "temperature_c", "temperature_f", "condition", "wind_speed_ms", "wind_from_degrees", "humidity_percent", "pressure_hpa", "cloud_cover_percent"], "additionalProperties": false}, "next_hours": {"type": "array", "items": {"type": "object", "properties": {"time": {"type": "string"}, "temperature_c": {"type": "string"}, "condition": {"type": "string"}, "precipitation_mm": {"type": "string"}}, "required": ["time", "temperature_c", "condition", "precipitation_mm"], "additionalProperties": false}, "maxItems": 6}, "daily": {"type": "array", "items": {"type": "object", "properties": {"date": {"type": "string"}, "min_c": {"type": "string"}, "max_c": {"type": "string"}, "precipitation_mm": {"type": "string"}, "condition": {"type": "string"}}, "required": ["date", "min_c", "max_c", "precipitation_mm", "condition"], "additionalProperties": false}, "maxItems": 6}, "other_places_with_this_name": {"type": "array", "items": {"type": "object"}, "maxItems": 6}, "forecast_updated": {"type": "string"}, "retrieved": {"type": "string"}, "source": {"type": "string"}, "credit": {"type": "string"}}, "required": ["place", "current", "next_hours", "daily", "other_places_with_this_name", "forecast_updated", "retrieved", "source", "credit"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"place": {"name": "Paris", "country": "FR", "country_name": "France", "region_code": "11", "latitude": "48.85", "longitude": "2.35", "timezone": "Europe/Paris", "population": 2138551}, "current": {"time": "2026-12-05T04:00:00Z", "temperature_c": "7.2", "temperature_f": "45.0", "condition": "rain", "wind_speed_ms": "3.4", "wind_from_degrees": "220", "humidity_percent": "81", "pressure_hpa": "1012", "cloud_cover_percent": "75"}, "next_hours": [{"time": "2026-12-05T05:00:00Z", "temperature_c": "7.7", "condition": "partlycloudy", "precipitation_mm": "0.0"}, {"time": "2026-12-05T06:00:00Z", "temperature_c": "8.2", "condition": "rain", "precipitation_mm": "0.2"}, {"time": "2026-12-05T07:00:00Z", "temperature_c": "8.7", "condition": "partlycloudy", "precipitation_mm": "0.0"}, {"time": "2026-12-05T08:00:00Z", "temperature_c": "9.2", "condition": "rain", "precipitation_mm": "0.2"}, {"time": "2026-12-05T09:00:00Z", "temperature_c": "9.7", "condition": "partlycloudy", "precipitation_mm": "0.0"}, {"time": "2026-12-05T10:00:00Z", "temperature_c": "10.2", "condition": "rain", "precipitation_mm": "0.2"}], "daily": [{"date": "2026-12-05", "min_c": "7.2", "max_c": "12.7", "precipitation_mm": "2.0", "condition": "rain"}, {"date": "2026-12-06", "min_c": "7.2", "max_c": "12.7", "precipitation_mm": "1.0", "condition": "rain"}], "other_places_with_this_name": [], "forecast_updated": "2026-12-05T03:30:00Z", "retrieved": "2026-12-05T03:50:00Z", "source": "MET Norway Locationforecast 2.0", "credit": "Based on data from MET Norway (NLOD 2.0 / CC BY 4.0). Place data from GeoNames (CC BY 4.0). Reformatted and shortened."}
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
