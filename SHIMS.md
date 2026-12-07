# Igneos Systems — MCP client packages

Public source repository for local client integrations with the [paid Igneos Systems product catalog](https://igneos.systems). The fixed remote MCP service is https://igneos.systems/mcp.php. Browse the [machine-readable paid product index](agent-skills-index.json) for tool names and prices.

| Ecosystem | Public source | Release status |
|---|---|---|
| npm / Node.js | [shims/npm](shims/npm) | Pays for calls from a local wallet within set limits. Runs today with `npx -y github:requiredtruth/igneos.systems`; registry release pending |
| Claude Code plugin | [plugins/igneos](plugins/igneos) | `/plugin install igneos --marketplace requiredtruth/igneos.systems`; installs the MCP server and two guides |
| Gemini CLI | [GEMINI.md](GEMINI.md) | GitHub source available; quote-only by default; offline manifest validation passed; installation and gallery indexing not yet independently verified |
| PyPI / Python | [shims/python](shims/python) | Build and install CI passed; registry release pending |
| JSR / Deno | [shims/jsr](shims/jsr) | Test, publish dry-run and live readback CI passed; registry release pending |
| crates.io / Rust | [shims/rust](shims/rust) | Source and 19 offline tests pass; live discovery read 127 tools; registry release pending |
| Go Modules | [shims/go](shims/go) | Source and CI pass; resolvable through proxy.golang.org as an untagged pseudo-version; no tagged release |
| Homebrew | Planned | Not published |
| Packagist / PHP | Planned | Not published |
| RubyGems | Planned | Not published |
| NuGet / .NET | Planned | Not published |

See [source build and payment instructions](shims/README.md), [client configuration](shims/CLIENTS.md) and [machine-readable package targets](shims/registry-targets.json). `node shims/check-registries.mjs` reads each public registry once and reports whether a name exists; an existing name is not proof of ownership. Package names are candidates until registry ownership and published versions are verified.

MCP discovery is available through the remote catalog. Product execution is paid in USDC through x402. The Node.js transport can sign each payment on your machine from a dedicated wallet, inside a per-call ceiling and a session budget ([how paying works](shims/npm/README.md#how-paying-works)). The other transports forward the authorization your payment-capable client supplies. Every transport preserves the remote response and the settlement receipt.

For products and support: https://igneos.systems · principal@igneos.systems.
