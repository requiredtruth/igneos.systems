---
name: igneos-travel-airport-runway-wind
description: "Live runway wind: Returns the current headwind, crosswind and gust crosswind in knots for an airport runway, from the airport's latest official METAR. Send a four-letter ICAO code and a runway such as 22L; the runway heading is the runway number times ten degrees. Use it for takeoff and landing checks and pilot briefings. Costs 0.005 USDC per call via x402."
---

# Igneos Travel Airport Runway Wind

Live runway wind: Returns the current headwind, crosswind and gust crosswind in knots for an airport runway, from the airport's latest official METAR. Send a four-letter ICAO code and a runway such as 22L; the runway heading is the runway number times ten degrees. Use it for takeoff and landing checks and pilot briefings. Costs 0.005 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/travel/airport-runway-wind.php

MCP tool: travel_airport_runway_wind

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/travel/airport-runway-wind.php?station=KDTW&runway=22L"
```

Input schema:

```json
{"type": "object", "properties": {"station": {"type": "string"}, "runway": {"type": "string"}}, "required": ["station", "runway"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"station": {"type": "string"}, "runway": {"type": "string"}, "runwayHeadingDegrees": {"type": "string"}, "observedAt": {"type": "string"}, "windDirection": {"type": "string"}, "windSpeedKnots": {"type": "string"}, "gustKnots": {"type": "string"}, "headwindKnots": {"type": "string"}, "crosswindKnots": {"type": "string"}, "crosswindFrom": {"type": "string"}, "gustCrosswindKnots": {"type": "string"}, "report": {"type": "string"}, "source": {"type": "string"}}, "required": ["station", "runway", "runwayHeadingDegrees", "observedAt", "windDirection", "windSpeedKnots", "gustKnots", "headwindKnots", "crosswindKnots", "crosswindFrom", "gustCrosswindKnots", "report", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"station": "KDTW", "runway": "22L", "runwayHeadingDegrees": "220", "observedAt": "1800000000", "windDirection": "calm", "windSpeedKnots": "0.0", "gustKnots": "none", "headwindKnots": "0.0", "crosswindKnots": "0.0", "crosswindFrom": "none", "gustCrosswindKnots": "0.0", "report": "KDTW 150800Z 00000KT 10SM CLR 00/M02 A3000", "source": "NOAA Aviation Weather Center"}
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
