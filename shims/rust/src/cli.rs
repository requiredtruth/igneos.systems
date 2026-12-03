//! Command-line entry points: the stdio server loop and read-only diagnostics.

use crate::http::HttpsTransport;
use crate::{
    discover, onboarding, price_range, tool_price, Bridge, Discovery, Transport, ENDPOINT,
    MAX_REQUEST,
};
use serde_json::{json, Value};
use std::io::{self, Read, Write};
use std::path::PathBuf;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

pub const VERSION: &str = env!("CARGO_PKG_VERSION");
/// How long a cached tool list is reused by `--list-tools`.
pub const CACHE_TTL: Duration = Duration::from_secs(300);
const ACTIONS: [&str; 5] = [
    "--doctor",
    "--list-tools",
    "--check-wallet",
    "--help",
    "--version",
];

pub fn usage() -> String {
    format!(
        "igneos-mcp {VERSION} - local stdio MCP transport for {ENDPOINT}

Usage:
  igneos-mcp                      Run as an MCP stdio server (newline-delimited JSON-RPC 2.0)
  igneos-mcp --doctor             Initialize and list tools; report health. Never purchases.
  igneos-mcp --list-tools [--refresh]
                                  Print all tools with x402 prices (cached 5 minutes)
  igneos-mcp --check-wallet       Show payment configuration presence and onboarding steps
  igneos-mcp --help | --version

Tool calls are paid per call in USDC through x402 (from $0.002). This transport
never reads keys or signs; a payment-capable client supplies the signed
payload in params._meta[\"x402/payment\"]. Docs: https://igneos.systems/
"
    )
}

/// Reads newline-delimited requests from `input` and writes one reply line each to `output`.
/// Only JSON-RPC replies are written to `output`; diagnostics go to stderr.
pub fn serve<T: Transport, R: Read, W: Write>(
    bridge: &mut Bridge<T>,
    mut input: R,
    mut output: W,
) -> io::Result<()> {
    fn emit<W: Write>(output: &mut W, line: Option<String>) -> io::Result<()> {
        if let Some(line) = line {
            output.write_all(line.as_bytes())?;
            output.write_all(b"\n")?;
            output.flush()?;
        }
        Ok(())
    }
    const TOO_LARGE: &str =
        r#"{"jsonrpc":"2.0","id":null,"error":{"code":-32600,"message":"Request too large"}}"#;
    let mut chunk = [0u8; 16_384];
    let mut pending: Vec<u8> = Vec::new();
    let mut oversized = false;
    loop {
        let read = match input.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => n,
            Err(e) if e.kind() == io::ErrorKind::Interrupted => continue,
            Err(e) => return Err(e),
        };
        let mut rest = &chunk[..read];
        while !rest.is_empty() {
            let (segment, newline) = match rest.iter().position(|b| *b == b'\n') {
                Some(at) => (&rest[..at], true),
                None => (rest, false),
            };
            if !oversized && pending.len() + segment.len() <= MAX_REQUEST {
                pending.extend_from_slice(segment);
            } else {
                oversized = true;
                pending.clear();
            }
            if !newline {
                break;
            }
            if oversized {
                emit(&mut output, Some(TOO_LARGE.to_owned()))?;
            } else if pending.iter().any(|b| !b.is_ascii_whitespace()) {
                emit(&mut output, bridge.handle(&pending))?;
            }
            pending.clear();
            oversized = false;
            rest = &rest[segment.len() + 1..];
        }
    }
    if oversized {
        emit(&mut output, Some(TOO_LARGE.to_owned()))?;
    } else if pending.iter().any(|b| !b.is_ascii_whitespace()) {
        emit(&mut output, bridge.handle(&pending))?;
    }
    Ok(())
}

fn cache_file() -> Option<PathBuf> {
    let base = std::env::var_os("XDG_CACHE_HOME")
        .filter(|v| !v.is_empty())
        .map(PathBuf::from)
        .or_else(|| {
            std::env::var_os("HOME")
                .filter(|v| !v.is_empty())
                .map(|h| PathBuf::from(h).join(".cache"))
        })
        .or_else(|| {
            std::env::var_os("LOCALAPPDATA")
                .filter(|v| !v.is_empty())
                .map(PathBuf::from)
        })?;
    Some(base.join("igneos-mcp").join("tools-rust.json"))
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as u64)
}

fn discovery_json(found: &Discovery, latency_ms: u64) -> Value {
    json!({"endpoint": ENDPOINT, "protocolVersion": found.protocol_version, "server": found.server,
           "tools": found.tools, "pages": found.pages, "truncated": found.truncated,
           "latencyMs": latency_ms, "fetchedAt": now_ms()})
}

/// Returns cached public discovery data when it is fresh and well formed.
pub fn read_cache() -> Option<Value> {
    let data: Value = serde_json::from_slice(&std::fs::read(cache_file()?).ok()?).ok()?;
    let fetched = data.get("fetchedAt")?.as_u64()?;
    let fresh = now_ms().saturating_sub(fetched) < CACHE_TTL.as_millis() as u64;
    (fresh && data.get("tools")?.is_array() && data.get("endpoint")?.as_str()? == ENDPOINT)
        .then_some(data)
}

/// Stores public discovery data only. Failure to cache is never an error.
pub fn write_cache(data: &Value) {
    let Some(path) = cache_file() else { return };
    let Some(dir) = path.parent() else { return };
    if std::fs::create_dir_all(dir).is_err() {
        return;
    }
    let temp = dir.join(format!("tools-rust.{}.tmp", std::process::id()));
    let mut options = std::fs::OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let written = options
        .open(&temp)
        .and_then(|mut f| f.write_all(data.to_string().as_bytes()));
    if written.is_err() || std::fs::rename(&temp, &path).is_err() {
        let _ = std::fs::remove_file(&temp);
    }
}

fn fetch() -> Result<Value, String> {
    let started = Instant::now();
    let mut bridge = Bridge::new(HttpsTransport::new());
    let found = discover(&mut bridge, VERSION)?;
    Ok(discovery_json(&found, started.elapsed().as_millis() as u64))
}

fn tools_of(data: &Value) -> &[Value] {
    data.get("tools")
        .and_then(Value::as_array)
        .map_or(&[], Vec::as_slice)
}

/// `--check-wallet`: reports presence only. Never prints or validates a key.
pub fn wallet_report() -> Value {
    let ceiling = std::env::var("IGNEOS_MAX_PRICE_USDC").ok();
    let ceiling_valid = ceiling
        .as_deref()
        .map(|c| c.parse::<f64>().is_ok_and(|v| v.is_finite() && v >= 0.002));
    json!({
        "payerKeyConfigured": std::env::var_os("IGNEOS_PAYER_KEY").is_some_and(|v| !v.is_empty()),
        "priceCeilingConfigured": ceiling.is_some(),
        "priceCeilingUSDC": ceiling,
        "priceCeilingValid": ceiling_valid,
        "balanceVerified": false,
        "transportSigns": false,
        "onboarding": onboarding(None),
    })
}

/// `--list-tools` output: one compact row per tool.
pub fn tool_rows(data: &Value, cached: bool) -> Value {
    let rows: Vec<Value> = tools_of(data)
        .iter()
        .map(|t| {
            json!({"name": t.get("name"), "title": t.get("title"), "description": t.get("description"),
                   "priceUSDC": tool_price(t),
                   "network": t.get("_meta").and_then(|m| m.get("x402/price")).and_then(|p| p.get("network")),
                   "inputSchema": t.get("inputSchema")})
        })
        .collect();
    json!({"endpoint": ENDPOINT, "cached": cached, "truncated": data.get("truncated"), "tools": rows})
}

/// `--doctor` output from discovery data.
pub fn doctor_report(data: &Value) -> Value {
    let tools = tools_of(data);
    let prices = price_range(tools).map(|(min, max, priced)| json!({"minUSDC": format!("{min:.3}"), "maxUSDC": format!("{max:.3}"), "priced": priced}));
    json!({"ok": true, "version": VERSION, "runtime": "rust", "endpoint": ENDPOINT,
           "protocolVersion": data.get("protocolVersion"),
           "server": data.get("server").and_then(|s| s.get("name")),
           "toolCount": tools.len(), "pages": data.get("pages"), "truncated": data.get("truncated"),
           "prices": prices, "latencyMs": data.get("latencyMs"),
           "paymentConfigured": std::env::var_os("IGNEOS_PAYER_KEY").is_some_and(|v| !v.is_empty()),
           "paidProbe": false})
}

fn print(value: &Value) {
    println!(
        "{}",
        serde_json::to_string_pretty(value).unwrap_or_default()
    );
}

/// Runs the binary. Returns the process exit code.
pub fn main_with(args: &[String]) -> i32 {
    if args.is_empty() {
        let mut bridge = Bridge::new(HttpsTransport::new());
        return match serve(&mut bridge, io::stdin().lock(), io::stdout().lock()) {
            Ok(()) => 0,
            Err(e) if e.kind() == io::ErrorKind::BrokenPipe => 0,
            Err(e) => {
                eprintln!("igneos-mcp: stdio failed: {e}");
                1
            }
        };
    }
    let action = args.iter().find(|a| ACTIONS.contains(&a.as_str()));
    let known = args
        .iter()
        .all(|a| ACTIONS.contains(&a.as_str()) || a == "--refresh");
    let Some(action) = action.filter(|_| known) else {
        eprint!("{}", usage());
        return 2;
    };
    match action.as_str() {
        "--help" => print!("{}", usage()),
        "--version" => println!("{VERSION}"),
        "--check-wallet" => print(&wallet_report()),
        other => {
            let refresh = args.iter().any(|a| a == "--refresh");
            let cached = if other == "--list-tools" && !refresh {
                read_cache()
            } else {
                None
            };
            let was_cached = cached.is_some();
            let data = match cached.map(Ok).unwrap_or_else(fetch) {
                Ok(data) => data,
                Err(reason) => {
                    eprintln!("Igneos diagnostics failed: {reason}");
                    return 1;
                }
            };
            if !was_cached {
                write_cache(&data);
            }
            if other == "--list-tools" {
                print(&tool_rows(&data, was_cached));
            } else {
                print(&doctor_report(&data));
            }
        }
    }
    0
}
