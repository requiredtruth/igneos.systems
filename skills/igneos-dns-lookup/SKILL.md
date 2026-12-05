---
name: igneos-dns-lookup
description: "DNS lookup: Returns the A, AAAA, CNAME, MX, NS, TXT, CAA or SOA records of any domain name with their TTLs, plus NOERROR or NXDOMAIN status, from public DNS resolvers. Send a domain and a record type. Use it for email setup checks, domain verification and uptime tools. Costs 0.005 USDC per call via x402."
---

# Igneos Dns Lookup

DNS lookup: Returns the A, AAAA, CNAME, MX, NS, TXT, CAA or SOA records of any domain name with their TTLs, plus NOERROR or NXDOMAIN status, from public DNS resolvers. Send a domain and a record type. Use it for email setup checks, domain verification and uptime tools. Costs 0.005 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/dns/lookup.php

MCP tool: dns_lookup

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/dns/lookup.php?domain=example.com&type=MX"
```

Input schema:

```json
{"type": "object", "properties": {"domain": {"type": "string"}, "type": {"type": "string", "enum": ["A", "AAAA", "CAA", "CNAME", "MX", "NS", "SOA", "TXT"]}}, "required": ["domain", "type"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"domain": {"type": "string"}, "type": {"type": "string"}, "status": {"type": "string"}, "count": {"type": "integer", "minimum": 0}, "records": {"type": "array", "items": {"type": "object", "properties": {"type": {"type": "string"}, "name": {"type": "string"}, "ttl": {"type": "string"}, "value": {"type": "string"}}, "required": ["type", "name", "ttl", "value"], "additionalProperties": false}, "maxItems": 30}, "resolver": {"type": "string"}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["domain", "type", "status", "count", "records", "resolver", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"domain": "example.com", "type": "MX", "status": "NOERROR", "count": 2, "records": [{"type": "MX", "name": "example.com", "ttl": "3600", "value": "10 mail.example.com"}, {"type": "MX", "name": "example.com", "ttl": "3600", "value": "20 backup.example.com"}], "resolver": "cloudflare-dns.com", "observedAt": "2026-12-05T04:00:00Z", "source": "public DNS-over-HTTPS resolver"}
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
