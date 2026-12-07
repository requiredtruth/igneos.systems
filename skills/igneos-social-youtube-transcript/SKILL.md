---
name: igneos-social-youtube-transcript
description: "YouTube transcript: Returns the public captions of a YouTube video or Short as timestamped segments and plain text, with the caption language. Send video (the 11-character video id) and optionally language such as en or es. Costs 0.005 USDC per call via x402."
---

# Igneos Social Youtube Transcript

YouTube transcript: Returns the public captions of a YouTube video or Short as timestamped segments and plain text, with the caption language. Send video (the 11-character video id) and optionally language such as en or es. Costs 0.005 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/social/youtube-transcript.php

MCP tool: social_youtube_transcript

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/social/youtube-transcript.php?video=dQw4w9WgXcQ"
```

Input schema:

```json
{"type": "object", "additionalProperties": false, "required": ["video"], "properties": {"video": {"type": "string", "pattern": "^[A-Za-z0-9_-]{11}$"}, "language": {"type": "string", "pattern": "^[a-z]{2,3}(-[A-Z]{2})?$"}}}
```

Output schema:

```json
{"type": "object", "properties": {"platform": {"type": "string"}, "video": {"type": "string"}, "url": {"type": "string"}, "type": {"type": "string"}, "language": {"type": "string"}, "segments": {"type": "array", "items": {"type": "object", "properties": {"startMs": {"type": "integer"}, "endMs": {"type": "integer"}, "text": {"type": "string"}}, "required": ["startMs", "endMs", "text"], "additionalProperties": false}, "maxItems": 1500}, "segmentCount": {"type": "integer"}, "text": {"type": "string"}, "truncated": {"type": "boolean"}, "cached": {"type": "boolean"}, "observedAt": {"type": "string"}, "source": {"type": "string"}}, "required": ["platform", "video", "url", "type", "language", "segments", "segmentCount", "text", "truncated", "cached", "observedAt", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"platform": "youtube", "video": "dQw4w9WgXcQ", "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "type": "video", "language": "English", "segments": [{"startMs": 18800, "endMs": 21880, "text": "We're no strangers to love"}, {"startMs": 22640, "endMs": 26960, "text": "You know the rules and so do I"}], "segmentCount": 2, "text": "We're no strangers to love You know the rules and so do I", "truncated": false, "cached": true, "observedAt": "2026-12-07T00:00:00Z", "source": "ScrapeCreators (public profile and caption data)"}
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
