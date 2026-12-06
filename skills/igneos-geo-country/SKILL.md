---
name: igneos-geo-country
description: "Country profile lookup: Returns a country's common and official name, ISO numeric code, capital, region, area, currencies, languages, demonym, phone calling code, internet domain, neighbouring countries, landlocked status, UN membership, flag and coordinates. Send a two- or three-letter country code such as DE or DEU. Use it for forms, checkout, travel and localisation. Costs 0.002 USDC per call via x402."
---

# Igneos Geo Country

Country profile lookup: Returns a country's common and official name, ISO numeric code, capital, region, area, currencies, languages, demonym, phone calling code, internet domain, neighbouring countries, landlocked status, UN membership, flag and coordinates. Send a two- or three-letter country code such as DE or DEU. Use it for forms, checkout, travel and localisation. Costs 0.002 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/geo/country.php

MCP tool: geo_country

Price: 0.002 USDC (2000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/geo/country.php?code=DE"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["code"], "properties": {"code": {"type": "string", "pattern": "^[A-Za-z]{2,3}$"}}}
```

Output schema:

```json
{"type": "object", "properties": {"code": {"type": "string"}, "code3": {"type": "string"}, "numericCode": {"type": "string"}, "name": {"type": "string"}, "officialName": {"type": "string"}, "capital": {"type": "string"}, "region": {"type": "string"}, "subregion": {"type": "string"}, "areaKm2": {"type": "string"}, "currencies": {"type": "array", "items": {"type": "object", "properties": {"code": {"type": "string"}, "name": {"type": "string"}, "symbol": {"type": "string"}}, "required": ["code", "name", "symbol"], "additionalProperties": false}, "maxItems": 6}, "languages": {"type": "array", "items": {"type": "string"}, "maxItems": 12}, "demonym": {"type": "string"}, "callingCode": {"type": "string"}, "tld": {"type": "string"}, "borders": {"type": "array", "items": {"type": "string"}, "maxItems": 20}, "landlocked": {"type": "boolean"}, "unMember": {"type": "boolean"}, "independent": {"type": "boolean"}, "flag": {"type": "string"}, "latitude": {"type": "string"}, "longitude": {"type": "string"}, "source": {"type": "string"}}, "required": ["code", "code3", "numericCode", "name", "officialName", "capital", "region", "subregion", "areaKm2", "currencies", "languages", "demonym", "callingCode", "tld", "borders", "landlocked", "unMember", "independent", "flag", "latitude", "longitude", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"code": "DE", "code3": "DEU", "numericCode": "276", "name": "Germany", "officialName": "Federal Republic of Germany", "capital": "Berlin", "region": "Europe", "subregion": "Western Europe", "areaKm2": "357114", "currencies": [{"code": "EUR", "name": "Euro", "symbol": "€"}], "languages": ["German"], "demonym": "German", "callingCode": "+49", "tld": ".de", "borders": ["AUT", "BEL", "CZE", "DNK", "FRA", "LUX", "NLD", "POL", "CHE"], "landlocked": false, "unMember": true, "independent": true, "flag": "🇩🇪", "latitude": "51", "longitude": "9", "source": "mledoze/countries open data (ODbL 1.0)"}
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
