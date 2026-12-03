# Igneos MCP — Go

Dependency-free local stdio bridge for the fixed Igneos paid MCP endpoint. From this directory, run `go test ./...` and `go run ./cmd/igneos-mcp`.

Tool execution stays remote and requires x402 USDC. Supply payment via MCP params._meta["x402/payment"] from a payment-capable client. The bridge does not sign or retry payments. A transport failure after a signed request requires reconciliation before another authorization.

A future approved module release uses a nested module tag (for example shims/go/v0.1.0). Registry publication and licensing are not yet verified; do not advertise a version before independent installation readback.
