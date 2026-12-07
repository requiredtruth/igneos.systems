# Igneos paid data tools for Gemini CLI

The Igneos MCP server exposes blockchain, market, treasury, domain and deterministic developer tools. Discovery is free; executing any product requires an exact USDC x402 payment. Read the current quote instead of assuming a price from documentation.

The extension starts the bundled Node.js transport with `IGNEOS_AUTOPAY=off`. Installing it never creates a payer wallet or enables local automatic signing. Calls without a payment return a quote, not a paid result.

Install from the public repository (requires Gemini CLI and Node.js 22+):

```sh
gemini extensions install https://github.com/requiredtruth/igneos.systems
```

Use `/mcp` in Gemini CLI to inspect the connection and tools. See [the first paid call guide](FIRST-PAID-CALL.md) for a deterministic checksum example and independent confirmation of the quote.

With the default quote-only connection, ask Gemini to call `crypto_hash_hmac` with `{"input":"hello","algorithms":"sha256,keccak256"}` and show the payment terms without signing. Match the resource, network, asset, recipient and price against the guide's direct unsigned HTTP quote. Expected: an x402 V2 challenge, not a paid checksum.

A user who explicitly wants the local connector to pay for tools may instead configure it in their own MCP settings, review a per-call ceiling and session budget, create a dedicated payer, and fund that payer with native USDC on Base. Instructions: [Node.js transport](shims/npm/README.md#how-paying-works). Keep the extension's quote-only connection unless the user deliberately chooses the paid configuration.

Do not request or disclose private keys or payment signatures. Do not retry a signed payment when settlement is uncertain; reconcile its receipt first.

The native manifest is available in this repository. Gemini CLI installation and extension gallery indexing are not yet independently verified.
