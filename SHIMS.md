# Igneos Systems — MCP client packages

Public source repository for local client integrations with the [paid Igneos Systems product catalog](https://igneos.systems). The fixed remote MCP service is https://igneos.systems/mcp.php. Browse the [machine-readable paid product index](agent-skills-index.json) for tool names and prices.

| Ecosystem | Public source | Release status |
|---|---|---|
| npm / Node.js | [shims/npm](shims/npm) | Build and install CI passed; registry release pending |
| PyPI / Python | [shims/python](shims/python) | Build and install CI passed; registry release pending |
| JSR / Deno | [shims/jsr](shims/jsr) | Test, publish dry-run and live readback CI passed; registry release pending |
| crates.io / Rust | [shims/rust](shims/rust) | Source and 19 offline tests pass; live discovery read 127 tools; registry release pending |
| Go Modules | [shims/go](shims/go) | Source and CI pass; resolvable through proxy.golang.org as an untagged pseudo-version; no tagged release |
| Homebrew | Planned | Not published |
| Packagist / PHP | Planned | Not published |
| RubyGems | Planned | Not published |
| NuGet / .NET | Planned | Not published |

See [source build and payment instructions](shims/README.md), [client configuration](shims/CLIENTS.md) and [machine-readable package targets](shims/registry-targets.json). `node shims/check-registries.mjs` reads each public registry once and reports whether a name exists; an existing name is not proof of ownership. Package names are candidates until registry ownership and published versions are verified.

MCP discovery is available through the remote catalog. Product execution is paid in USDC through x402; your payment-capable client supplies the authorization in the MCP request and receives the settlement receipt. The transport preserves the remote response. Configure your wallet separately.

For products and support: https://igneos.systems · principal@igneos.systems.
