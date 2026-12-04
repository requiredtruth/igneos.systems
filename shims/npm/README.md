# Igneos MCP (Node.js)

Local stdio transport for the paid Igneos Systems MCP catalog. Node.js 22 or newer. From source: `node bin/igneos-mcp.mjs`. The remote server is https://igneos.systems/mcp.php. Discovery is available; tool calls use x402 USDC and require a payment-capable client. See https://igneos.systems for product prices and usage.

Package name/version is a release candidate; registry availability is not yet verified.

See [package release status](../../SHIMS.md) for current availability.

## Local diagnostic commands

From the npm shim directory (registry publication is still pending):

```sh
node bin/igneos-mcp.mjs --doctor
node bin/igneos-mcp.mjs --list-tools --refresh
node bin/igneos-mcp.mjs --check-wallet
node bin/igneos-mcp.mjs --help
```

Doctor initializes MCP, follows every tool page and reports the tool count, price range and latency without purchasing anything. List-tools caches only public discovery data locally for five minutes; refresh bypasses it. Check-wallet reports configuration presence, never prints credentials or claims a verified balance. The transport supports JSON responses, session headers, bounded messages and discovery-only retries; no SSE stream support or automatic signing. Signed calls are never retried. Set `IGNEOS_MAX_PRICE_USDC` in the transport environment to enforce a decimal per-call ceiling against the amounts declared in a v2 payment payload; malformed or unreadable amounts are refused before any request. This is a local preflight, not cryptographic verification of the payment. Paid notifications without a JSON-RPC ID are not forwarded. An expired session requires reinitialization.

## Configure your agent

See [../CLIENTS.md](../CLIENTS.md) for Claude Desktop, Cursor, Windsurf, Cline, Roo Code, Continue and Zed configuration and the verified compatibility matrix.

Claude Desktop, Cursor, Windsurf and Cline accept a local stdio server configuration of this form (choose the appropriate MCP settings file for your client). Use an absolute path to your local clone:

```json
{
  "mcpServers": {
    "igneos": {
      "command": "node",
      "args": ["/absolute/path/igneos.systems/shims/npm/bin/igneos-mcp.mjs"]
    }
  }
}
```

For payment, use a trusted local x402 signer adapter: create a dedicated Base wallet, fund native USDC within an approved budget, store IGNEOS_PAYER_KEY privately in the signer environment, and configure IGNEOS_MAX_PRICE_USDC there. The transport itself does not read the key to sign or spend. A paid call must provide the signed PaymentPayload in params._meta["x402/payment"]. The server's exact quote, network and recipient are authoritative; see https://igneos.systems/. If an unsigned call returns a payment challenge, the bridge retains the challenge and attaches structured onboarding in result._meta["igneos/onboarding"]. Never send wallet keys to the server or assistant.
