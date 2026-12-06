# Igneos MCP client shims

Local stdio clients for the [Igneos Systems paid tool catalog](https://igneos.systems). The remote service remains at https://igneos.systems/mcp.php. Discovery uses MCP initialize and tools/list; actual tool execution requires x402 USDC payment. A payment-capable client supplies the x402 PaymentPayload in `params._meta["x402/payment"]` and receives the receipt in `result._meta["x402/payment-response"]`. An unsigned call returns the payment challenge. The Node.js transport can also sign payments itself from a dedicated wallet on your machine, inside a per-call ceiling and a session budget: see [npm/README.md](npm/README.md). The other transports do not sign.

## Source builds

- Node.js 22+: `cd shims/npm && npm test && node bin/igneos-mcp.mjs` (`--wallet-new`, `--check-wallet` and `--buy` set up and try local payment)
- Rust 1.74+: `cd shims/rust && cargo test && cargo build --release && ./target/release/igneos-mcp --doctor`
- Python 3.10+: `cd shims/python && PYTHONPATH=src python -m unittest discover -s tests && PYTHONPATH=src python -m igneos_mcp`
- Deno 2: `cd shims/jsr && deno test --allow-read --allow-write --allow-env && deno run --allow-net=igneos.systems --allow-env cli.ts`
- Go: `cd shims/go && go test ./... && go install ./cmd/igneos-mcp` ([Go guide](go/README.md)).

For a live quote before creating or funding a wallet, see the [quote-only example](../FIRST-PAID-CALL.md#1-check-the-quote-without-spending).

Configure an MCP client with the local executable as its command and stdio as the transport. Use absolute paths when configuring desktop applications. Client-by-client configuration and verified checks: [CLIENTS.md](CLIENTS.md). The registry packages are not advertised until their releases are verified. See [package release status](../SHIMS.md) for current availability.

The transport forwards one JSON-RPC message per line to the fixed remote endpoint, preserving payment metadata and returning JSON-RPC responses on stdout. It does not retry a signed call. If a transport failure occurs after a signed request, reconcile the original payment before a new authorization.

For payment details see the [public product documentation](https://igneos.systems). Support: principal@igneos.systems.
