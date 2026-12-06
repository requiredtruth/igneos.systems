# Igneos MCP — Go

Dependency-free local stdio bridge for the fixed Igneos paid MCP endpoint. From this directory, run `go test ./...` and `go run ./cmd/igneos-mcp`. See [MCP client configuration](../CLIENTS.md) for setup examples.

Browse the [machine-readable paid product index](../../agent-skills-index.json) for tool names and prices.

Tool execution stays remote and requires x402 USDC. Supply payment via MCP params._meta["x402/payment"] from a payment-capable client. The bridge does not sign or retry payments. A transport failure after a signed request requires reconciliation before another authorization.

See the [first paid call guide](../../FIRST-PAID-CALL.md) for an unsigned quote and an example receipt.

From a source checkout, install the CLI with `go install ./cmd/igneos-mcp` from `shims/go`. The versioned install path is `github.com/requiredtruth/igneos.systems/shims/go/cmd/igneos-mcp@VERSION`. Use an independently verified version. A tagged release uses a nested Git tag such as `shims/go/v0.1.0`. Tagged publication and licensing are pending.

See [package release status](../../SHIMS.md) for current availability.
