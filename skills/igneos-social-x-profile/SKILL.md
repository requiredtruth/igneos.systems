---
name: igneos-social-x-profile
description: "X (Twitter) profile by handle: Returns display name, bio, location, follower, following, post and like counts, blue-check status, account creation date and profile image of a public X account. Send handle, with or without @. Costs 0.004 USDC per call via x402."
---

# Igneos Social X Profile

X (Twitter) profile by handle: Returns display name, bio, location, follower, following, post and like counts, blue-check status, account creation date and profile image of a public X account. Send handle, with or without @. Costs 0.004 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/social/x-profile.php

MCP tool: social_x_profile

Price: 0.004 USDC (4000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/social/x-profile.php?handle=jack"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["handle"], "properties": {"handle": {"type": "string", "pattern": "^@?[A-Za-z0-9_]{1,15}$"}}}
```

Output schema:

```json
{"type": "object", "properties": {"platform": {"type": "string"}, "handle": {"type": "string"}, "id": {"type": "string"}, "name": {"type": "string"}, "description": {"type": "string"}, "location": {"type": "string"}, "followers": {"type": "integer"}, "following": {"type": "integer"}, "posts": {"type": "integer"}, "likes": {"type": "integer"}, "media": {"type": "integer"}, "blueVerified": {"type": "boolean"}, "createdAt": {"type": "string"}, "profileImage": {"type": "string"}, "url": {"type": "string"}, "cached": {"type": "boolean"}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["platform", "handle", "id", "name", "description", "location", "followers", "following", "posts", "likes", "media", "blueVerified", "createdAt", "profileImage", "url", "cached", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"platform": "x", "handle": "jack", "id": "12", "name": "jack", "description": "no state is the best state", "location": "", "followers": 6500000, "following": 4, "posts": 30000, "likes": 36000, "media": 2500, "blueVerified": true, "createdAt": "Tue Mar 21 20:50:14 +0000 2006", "profileImage": "https://pbs.twimg.com/profile_images/1/x_normal.jpg", "url": "https://x.com/jack", "cached": false, "observedAt": "2026-12-07T00:00:00Z", "source": "ScrapeCreators (public profile and caption data)"}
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
