---
name: igneos-compliance-lei-lookup
description: "LEI lookup from the official GLEIF index: Returns the record of a Legal Entity Identifier or the companies matching a name, with legal name, entity and LEI status, legal form, jurisdiction, business register number, legal and headquarters address, renewal date, BIC codes and the direct and top-level parent company. Send lei or name. Use it for KYB, counterparty checks and entity resolution. Costs 0.005 USDC per call via x402."
---

# Igneos Compliance Lei Lookup

LEI lookup from the official GLEIF index: Returns the record of a Legal Entity Identifier or the companies matching a name, with legal name, entity and LEI status, legal form, jurisdiction, business register number, legal and headquarters address, renewal date, BIC codes and the direct and top-level parent company. Send lei or name. Use it for KYB, counterparty checks and entity resolution. Costs 0.005 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/compliance/lei-lookup.php

MCP tool: compliance_lei_lookup

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/compliance/lei-lookup.php?lei=HWUPKR0MPOU8FGXBT394"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "minProperties": 1, "maxProperties": 1, "properties": {"lei": {"type": "string", "pattern": "^[A-Za-z0-9]{20}$"}, "name": {"type": "string", "minLength": 2, "maxLength": 100}}}
```

Output schema:

```json
{"type": "object", "properties": {"query": {"type": "object", "properties": {"kind": {"type": "string"}, "value": {"type": "string"}}, "required": ["kind", "value"], "additionalProperties": false}, "totalMatches": {"type": "integer"}, "records": {"type": "array", "items": {"type": "object", "properties": {"lei": {"type": "string"}, "legalName": {"type": "string"}, "otherNames": {"type": "array", "items": {"type": "string"}, "maxItems": 5}, "entityStatus": {"type": "string"}, "category": {"type": "string"}, "legalFormCode": {"type": "string"}, "jurisdiction": {"type": "string"}, "registeredAt": {"type": "string"}, "registeredAs": {"type": "string"}, "creationDate": {"type": "string"}, "legalAddress": {"type": "object", "properties": {"lines": {"type": "array", "items": {"type": "string"}, "maxItems": 4}, "city": {"type": "string"}, "region": {"type": "string"}, "country": {"type": "string"}, "postalCode": {"type": "string"}}, "required": ["lines", "city", "region", "country", "postalCode"], "additionalProperties": false}, "headquartersAddress": {"type": "object", "properties": {"lines": {"type": "array", "items": {"type": "string"}, "maxItems": 4}, "city": {"type": "string"}, "region": {"type": "string"}, "country": {"type": "string"}, "postalCode": {"type": "string"}}, "required": ["lines", "city", "region", "country", "postalCode"], "additionalProperties": false}, "registration": {"type": "object", "properties": {"status": {"type": "string"}, "initialRegistrationDate": {"type": "string"}, "lastUpdateDate": {"type": "string"}, "nextRenewalDate": {"type": "string"}, "managingLou": {"type": "string"}, "corroborationLevel": {"type": "string"}}, "required": ["status", "initialRegistrationDate", "lastUpdateDate", "nextRenewalDate", "managingLou", "corroborationLevel"], "additionalProperties": false}, "bic": {"type": "array", "items": {"type": "string"}, "maxItems": 5}, "directParent": {"type": "object", "properties": {"lei": {"type": "string"}, "legalName": {"type": "string"}}, "required": ["lei", "legalName"], "additionalProperties": false}, "ultimateParent": {"type": "object", "properties": {"lei": {"type": "string"}, "legalName": {"type": "string"}}, "required": ["lei", "legalName"], "additionalProperties": false}}, "required": ["lei", "legalName", "otherNames", "entityStatus", "category", "legalFormCode", "jurisdiction", "registeredAt", "registeredAs", "creationDate", "legalAddress", "headquartersAddress", "registration", "bic", "directParent", "ultimateParent"], "additionalProperties": false}, "maxItems": 5}, "dataPublished": {"type": "string"}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["query", "totalMatches", "records", "dataPublished", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"query": {"kind": "lei", "value": "HWUPKR0MPOU8FGXBT394"}, "totalMatches": 1, "records": [{"lei": "HWUPKR0MPOU8FGXBT394", "legalName": "Apple Inc.", "otherNames": ["APPLE COMPUTER, INC."], "entityStatus": "ACTIVE", "category": "GENERAL", "legalFormCode": "H1UM", "jurisdiction": "US-CA", "registeredAt": "RA000598", "registeredAs": "C0806592", "creationDate": "1977-01-03", "legalAddress": {"lines": ["One Apple Park Way"], "city": "Cupertino", "region": "US-CA", "country": "US", "postalCode": "95014"}, "headquartersAddress": {"lines": ["One Apple Park Way"], "city": "Cupertino", "region": "US-CA", "country": "US", "postalCode": "95014"}, "registration": {"status": "ISSUED", "initialRegistrationDate": "2012-06-06", "lastUpdateDate": "2026-05-21", "nextRenewalDate": "2027-06-05", "managingLou": "EVK05KS7XY1DEII3R011", "corroborationLevel": "FULLY_CORROBORATED"}, "bic": [], "directParent": {"lei": "", "legalName": ""}, "ultimateParent": {"lei": "", "legalName": ""}}], "dataPublished": "2026-12-05T08:00:00Z", "observedAt": "2026-12-05T04:00:00Z", "source": "GLEIF Global LEI Index (api.gleif.org, CC0)"}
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
