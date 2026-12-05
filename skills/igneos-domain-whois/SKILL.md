---
name: igneos-domain-whois
description: "Domain WHOIS lookup: Returns whether a domain is registered, its registrar and IANA ID, creation, expiry and last-update dates, age in days, days to expiry, status codes, name servers, DNSSEC and the registrar's abuse email, straight from the registry's RDAP service. Send a domain name. Use it for domain research, brand protection and expiry alerts. Costs 0.005 USDC per call via x402."
---

# Igneos Domain Whois

Domain WHOIS lookup: Returns whether a domain is registered, its registrar and IANA ID, creation, expiry and last-update dates, age in days, days to expiry, status codes, name servers, DNSSEC and the registrar's abuse email, straight from the registry's RDAP service. Send a domain name. Use it for domain research, brand protection and expiry alerts. Costs 0.005 USDC per call via x402.

## Data source and freshness

Public DNS and registry RDAP observations. See the response for observed records and unavailable fields.

## Request

GET https://igneos.systems/api/v1/domain/whois.php

MCP tool: domain_whois

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/domain/whois.php?domain=example.com"
```

Input schema:

```json
{"type": "object", "required": ["domain"], "additionalProperties": false, "properties": {"domain": {"type": "string", "minLength": 4, "maxLength": 253, "pattern": "^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\\.)+([a-z]{2,63}|xn--[a-z0-9-]{1,59})$"}}}
```

Output schema:

```json
{"type": "object", "additionalProperties": false, "required": ["domain", "registered", "registrar", "registrarIanaId", "registeredAt", "expiresAt", "updatedAt", "ageDays", "daysToExpiry", "status", "nameservers", "dnssec", "abuseEmail", "rdapServer", "observedAt", "source"], "properties": {"domain": {"type": "string"}, "registered": {"type": "boolean"}, "registrar": {"type": ["string", "null"]}, "registrarIanaId": {"type": ["string", "null"]}, "registeredAt": {"type": ["string", "null"]}, "expiresAt": {"type": ["string", "null"]}, "updatedAt": {"type": ["string", "null"]}, "ageDays": {"type": ["integer", "null"]}, "daysToExpiry": {"type": ["integer", "null"]}, "status": {"type": "array", "items": {"type": "string"}, "maxItems": 12}, "nameservers": {"type": "array", "items": {"type": "string"}, "maxItems": 12}, "dnssec": {"type": ["boolean", "null"]}, "abuseEmail": {"type": ["string", "null"]}, "rdapServer": {"type": "string"}, "observedAt": {"type": "string"}, "source": {"type": "string"}}}
```

Illustrative example output (not a live observation):

```json
{"domain": "example.com", "registered": true, "registrar": "RESERVED-Internet Assigned Numbers Authority", "registrarIanaId": "376", "registeredAt": "1995-08-14T04:00:00Z", "expiresAt": "2027-08-13T04:00:00Z", "updatedAt": "2026-08-14T07:01:39Z", "ageDays": 11436, "daysToExpiry": 251, "status": ["client delete prohibited", "client transfer prohibited", "client update prohibited"], "nameservers": ["a.iana-servers.net", "b.iana-servers.net"], "dnssec": true, "abuseEmail": "abuse@example.net", "rdapServer": "rdap.verisign.com", "observedAt": "2026-12-05T04:00:00Z", "source": "registry RDAP"}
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
