---
name: igneos-travel-airport-forecast-flight-category
description: "Airport forecast flight category: Returns the FAA flight category (VFR, MVFR, IFR or LIFR) for each change period in an airport's current official TAF, with ceiling, visibility and the worst category still ahead. Temporary and probability groups are not included. Send a four-letter ICAO code such as KDTW. Use it for arrival planning and delay risk checks. Costs 0.005 USDC per call via x402."
---

# Igneos Travel Airport Forecast Flight Category

Airport forecast flight category: Returns the FAA flight category (VFR, MVFR, IFR or LIFR) for each change period in an airport's current official TAF, with ceiling, visibility and the worst category still ahead. Temporary and probability groups are not included. Send a four-letter ICAO code such as KDTW. Use it for arrival planning and delay risk checks. Costs 0.005 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/travel/airport-forecast-flight-category.php

MCP tool: travel_airport_forecast_flight_category

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/travel/airport-forecast-flight-category.php?station=KDTW"
```

Input schema:

```json
{"type": "object", "properties": {"station": {"type": "string"}}, "required": ["station"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"station": {"type": "string"}, "validFrom": {"type": "string"}, "validTo": {"type": "string"}, "worstCategory": {"type": "string"}, "periods": {"type": "array", "items": {"type": "object", "properties": {"from": {"type": "string"}, "flightCategory": {"type": "string"}, "ceilingFeet": {"type": "string"}, "visibilityMiles": {"type": "string"}}, "required": ["from", "flightCategory", "ceilingFeet", "visibilityMiles"], "additionalProperties": false}, "maxItems": 10}, "report": {"type": "string"}, "source": {"type": "string"}}, "required": ["station", "validFrom", "validTo", "worstCategory", "periods", "report", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"station": "KDTW", "validFrom": "1799996400", "validTo": "1800072000", "worstCategory": "IFR", "periods": [{"from": "1799996400", "flightCategory": "VFR", "ceilingFeet": "none", "visibilityMiles": "6"}, {"from": "1800021600", "flightCategory": "IFR", "ceilingFeet": "800", "visibilityMiles": "3"}], "report": "TAF KDTW 150720Z 1508/1612 27010KT P6SM SCT050 FM151400 30012KT 3SM BR OVC008", "source": "NOAA Aviation Weather Center"}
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
