# Igneos Systems — MCP client packages

Public source repository for local client integrations with the [paid Igneos Systems product catalog](https://igneos.systems). The fixed remote MCP service is https://igneos.systems/mcp.php.

| Ecosystem | Public source | Release status |
|---|---|---|
| npm / Node.js | [shims/npm](shims/npm) | Build and install CI passed; registry release pending |
| PyPI / Python | [shims/python](shims/python) | Build and install CI passed; registry release pending |
| JSR / Deno | Planned | Not published |
| crates.io / Rust | Planned | Not published |
| Go Modules | Planned | Not published |
| Homebrew | Planned | Not published |
| Packagist / PHP | Planned | Not published |
| RubyGems | Planned | Not published |
| NuGet / .NET | Planned | Not published |

See [source build and payment instructions](shims/README.md) and [machine-readable package targets](shims/registry-targets.json). Package names are candidates until registry ownership and published versions are verified.

MCP discovery is available through the remote catalog. Product execution is paid in USDC through x402; your payment-capable client supplies the authorization in the MCP request and receives the settlement receipt. The transport preserves the remote response. Configure your wallet separately.

For products and support: https://igneos.systems · principal@igneos.systems.
