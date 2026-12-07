---
name: igneos-social-tiktok-profile
description: "TikTok profile by handle: Returns nickname, bio, bio link, follower, following, like and video counts, verified and private status, and avatar of a public TikTok creator account. Send handle, with or without @. Costs 0.005 USDC per call via x402."
---

# Igneos Social Tiktok Profile

TikTok profile by handle: Returns nickname, bio, bio link, follower, following, like and video counts, verified and private status, and avatar of a public TikTok creator account. Send handle, with or without @. Costs 0.005 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/social/tiktok-profile.php

MCP tool: social_tiktok_profile

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/social/tiktok-profile.php?handle=khaby.lame"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["handle"], "properties": {"handle": {"type": "string", "pattern": "^@?[A-Za-z0-9_.]{2,24}$"}}}
```

Output schema:

```json
{"type": "object", "properties": {"platform": {"type": "string"}, "handle": {"type": "string"}, "id": {"type": "string"}, "nickname": {"type": "string"}, "bio": {"type": "string"}, "bioLink": {"type": "string"}, "followers": {"type": "integer"}, "following": {"type": "integer"}, "likes": {"type": "integer"}, "videos": {"type": "integer"}, "verified": {"type": "boolean"}, "private": {"type": "boolean"}, "avatar": {"type": "string"}, "url": {"type": "string"}, "cached": {"type": "boolean"}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["platform", "handle", "id", "nickname", "bio", "bioLink", "followers", "following", "likes", "videos", "verified", "private", "avatar", "url", "cached", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"platform": "tiktok", "handle": "khaby.lame", "id": "127905465618821121", "nickname": "Khabane lame", "bio": "Se vuoi ridere sei nel posto giusto", "bioLink": "", "followers": 162000000, "following": 80, "likes": 2600000000, "videos": 1300, "verified": true, "private": false, "avatar": "https://p16-sign.tiktokcdn.com/a.jpeg", "url": "https://www.tiktok.com/@khaby.lame", "cached": false, "observedAt": "2026-12-07T00:00:00Z", "source": "ScrapeCreators (public profile and caption data)"}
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
