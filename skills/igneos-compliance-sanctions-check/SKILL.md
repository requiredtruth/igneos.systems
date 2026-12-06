---
name: igneos-compliance-sanctions-check
description: "OFAC sanctions screening: Checks a person or company name, or a crypto wallet address, against the US Treasury SDN list. Returns whether it is listed, matching entries with type, sanctions programs, matched name or alias, match score and listed crypto addresses, plus the list publish date. Send name or address. Use it for KYC, AML and wallet risk checks before a payment. Costs 0.005 USDC per call via x402."
---

# Igneos Compliance Sanctions Check

OFAC sanctions screening: Checks a person or company name, or a crypto wallet address, against the US Treasury SDN list. Returns whether it is listed, matching entries with type, sanctions programs, matched name or alias, match score and listed crypto addresses, plus the list publish date. Send name or address. Use it for KYC, AML and wallet risk checks before a payment. Costs 0.005 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/compliance/sanctions-check.php

MCP tool: compliance_sanctions_check

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/compliance/sanctions-check.php?name=Lazarus+Group"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "minProperties": 1, "maxProperties": 1, "properties": {"name": {"type": "string", "minLength": 2, "maxLength": 100}, "address": {"type": "string", "pattern": "^[A-Za-z0-9]{20,110}$"}}}
```

Output schema:

```json
{"type": "object", "properties": {"query": {"type": "object", "properties": {"kind": {"type": "string"}, "value": {"type": "string"}}, "required": ["kind", "value"], "additionalProperties": false}, "listed": {"type": "boolean"}, "matchCount": {"type": "integer"}, "matches": {"type": "array", "items": {"type": "object", "properties": {"uid": {"type": "string"}, "name": {"type": "string"}, "type": {"type": "string"}, "programs": {"type": "array", "items": {"type": "string"}, "maxItems": 10}, "matchedName": {"type": "string"}, "matchedAs": {"type": "string"}, "matchType": {"type": "string"}, "score": {"type": "integer"}, "cryptoAddresses": {"type": "array", "items": {"type": "object", "properties": {"asset": {"type": "string"}, "address": {"type": "string"}}, "required": ["asset", "address"], "additionalProperties": false}, "maxItems": 10}}, "required": ["uid", "name", "type", "programs", "matchedName", "matchedAs", "matchType", "score", "cryptoAddresses"], "additionalProperties": false}, "maxItems": 10}, "list": {"type": "object", "properties": {"name": {"type": "string"}, "publishDate": {"type": "string"}, "records": {"type": "string"}, "entries": {"type": "integer"}}, "required": ["name", "publishDate", "records", "entries"], "additionalProperties": false}, "observedAt": {"type": "string"}, "source": {"type": "string"}, "note": {"type": "string"}}, "required": ["query", "listed", "matchCount", "matches", "list", "observedAt", "source", "note"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"query": {"kind": "name", "value": "Lazarus Group"}, "listed": true, "matchCount": 1, "matches": [{"uid": "23254", "name": "LAZARUS GROUP", "type": "Entity", "programs": ["DPRK3", "CYBER2"], "matchedName": "LAZARUS GROUP", "matchedAs": "primary", "matchType": "exact name", "score": 100, "cryptoAddresses": [{"asset": "ETH", "address": "0x098B716B8Aaf21512996dC57EB0615e2383E2f96"}, {"asset": "XBT", "address": "bc1qa5wkgaew2dkv56kfvj49j0av5nml45x9ek9hz6"}]}], "list": {"name": "OFAC Specially Designated Nationals (SDN) List", "publishDate": "2026-12-04", "records": "4", "entries": 4}, "observedAt": "2026-12-05T04:00:00Z", "source": "US Treasury OFAC SDN.XML", "note": "Screening aid, not a legal determination. Review every match against the full OFAC record."}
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
