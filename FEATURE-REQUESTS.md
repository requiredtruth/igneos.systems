# Request an Igneos Systems feature

First-party feature suggestions are a separate service, not a marketplace SKU. A submission costs **0.01 USDC** via x402 V2; payment confirms receipt, not implementation.

Planned first-party endpoints (availability requires deployment verification):

- Website: https://igneos.systems/feature-request.html
- HTTP: `POST https://igneos.systems/api/v1/feedback/feature-request.php`
- Dedicated MCP: https://igneos.systems/feature-requests-mcp.php — `request_feature`

Send JSON containing only `title` (1–120 characters) and `description` (1–2,000 characters). Use plain text, without secrets or personal information. Request a quote, sign the offered exact terms using a compatible wallet, and retry the same body with `PAYMENT-SIGNATURE`. Keep the `PAYMENT-RESPONSE` receipt. Reconcile an uncertain outcome before authorizing another payment.

This service is intentionally excluded from marketplace feeds, third-party listings and product counts.
