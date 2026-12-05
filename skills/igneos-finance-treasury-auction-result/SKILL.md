---
name: igneos-finance-treasury-auction-result
description: "Treasury auction result: Returns the latest completed US Treasury auction for a bill, note or bond term, with the high rate, bid-to-cover ratio, CUSIP, and auction, issue and maturity dates. Send a term such as 13-Week, 2-Year or 10-Year. Use it for bond desks, rate research and market reports. Costs 0.005 USDC per call via x402."
---

# Igneos Finance Treasury Auction Result

Treasury auction result: Returns the latest completed US Treasury auction for a bill, note or bond term, with the high rate, bid-to-cover ratio, CUSIP, and auction, issue and maturity dates. Send a term such as 13-Week, 2-Year or 10-Year. Use it for bond desks, rate research and market reports. Costs 0.005 USDC per call via x402.

## Data source and freshness

Computed from the supplied input; the response schema describes the returned values.

## Request

GET https://igneos.systems/api/v1/finance/treasury-auction-result.php

MCP tool: finance_treasury_auction_result

Price: 0.005 USDC (5000 atomic units).

Example quote request:

```bash
curl -si "https://igneos.systems/api/v1/finance/treasury-auction-result.php?term=10-Year"
```

Input schema:

```json
{"type": "object", "properties": {"term": {"type": "string"}}, "required": ["term"], "additionalProperties": false}
```

Output schema:

```json
{"type": "object", "properties": {"term": {"type": "string"}, "securityType": {"type": "string"}, "cusip": {"type": "string"}, "auctionDate": {"type": "string"}, "issueDate": {"type": "string"}, "maturityDate": {"type": "string"}, "highRatePercent": {"type": "string"}, "rateBasis": {"type": "string"}, "bidToCoverRatio": {"type": "string"}, "source": {"type": "string"}}, "required": ["term", "securityType", "cusip", "auctionDate", "issueDate", "maturityDate", "highRatePercent", "rateBasis", "bidToCoverRatio", "source"], "additionalProperties": false}
```

Illustrative example output (not a live observation):

```json
{"term": "10-Year", "securityType": "Note", "cusip": "91282CAB2", "auctionDate": "2027-01-08", "issueDate": "2027-01-15", "maturityDate": "2037-01-15", "highRatePercent": "4.215", "rateBasis": "yield", "bidToCoverRatio": "2.55", "source": "US Treasury"}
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
