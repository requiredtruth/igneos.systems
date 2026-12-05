# Make your first paid Igneos call

Start with a predictable SHA-256 checksum for the public text `hello`. You can check the exact price without a wallet or a payment. The example was verified to return an x402 V2 quote of **0.002 USDC on Base** on 2026-12-05. The live quote is authoritative.

## 1. Check the quote without spending

```sh
curl --silent --show-error --include \
  'https://igneos.systems/api/v1/crypto/hash-hmac.php?input=hello&algorithms=sha256,keccak256'
```

Expect **HTTP 402** and a `PAYMENT-REQUIRED` header. This is the normal quote, not a failed purchase. Decode the header locally as Base64 JSON, or open it in an x402-capable client. Check x402 version 2, the Igneos resource, the recipient, the asset and the selected network. For Base (`eip155:8453`), an amount of `2000` for native USDC is 0.002 USDC. If anything differs from what you intended to authorize, stop before signing.

## 2. Authorize one call, then check the result

Use a funded wallet on the offered network and a payment-capable client you trust. If you're setting up a client, use the [x402 buyer quickstart](https://docs.cdp.coinbase.com/x402/buyer/quickstart). Set a spend limit before using the client. Use the identical GET URL with the client. In x402 V2, the client retries that GET with `PAYMENT-SIGNATURE`. Never paste a wallet key or signed payment into an issue, chat or support message.

On success, expect **HTTP 200**, a `PAYMENT-RESPONSE` settlement header, and this value at `digests.sha256`:

```text
0x2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824
```

If the signed call times out, check the original settlement before authorizing another payment. If you need help, email [principal@igneos.systems](mailto:principal@igneos.systems) with the route, time and HTTP status; leave out wallet keys and payment signatures.

## Use MCP instead

Connect to `https://igneos.systems/mcp.php`. Listing tools is free. Call `crypto_hash_hmac` with `{"input":"hello","algorithms":"sha256,keccak256"}` to get the quote. For execution, use a payment-capable MCP client that supports Igneos's x402 metadata; the local transports don't sign for you. See the [client setup and payment guidance](shims/CLIENTS.md) and [product schema](https://igneos.systems/openapi.json).
