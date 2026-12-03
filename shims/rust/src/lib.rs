//! Local stdio transport for the Igneos Systems paid MCP catalog.
//!
//! One JSON-RPC 2.0 message per line on stdin is forwarded to the fixed remote
//! endpoint over Streamable HTTP, and the reply is written as one line on
//! stdout. Tool execution stays remote and is paid per call in USDC through
//! x402. This transport never reads wallet keys, never signs, and never
//! retries a request that carries a signed payment.

use serde_json::{json, Map, Value};
use std::time::Duration;

pub mod cli;
pub mod http;

/// The only host this transport ever contacts.
pub const ENDPOINT: &str = "https://igneos.systems/mcp.php";
/// Largest accepted request line, in bytes.
pub const MAX_REQUEST: usize = 65_536;
/// Largest accepted remote response, in bytes.
pub const MAX_RESPONSE: usize = 8 * 1024 * 1024;
/// Largest accepted PAYMENT-REQUIRED header, in bytes.
pub const MAX_CHALLENGE_HEADER: usize = 65_536;
/// Attempts for unsigned, idempotent discovery requests.
pub const DISCOVERY_ATTEMPTS: u32 = 3;

const PAYMENT_META: &str = "x402/payment";
const CHALLENGE_META: &str = "x402/payment-required";
const ONBOARDING_META: &str = "igneos/onboarding";

/// One HTTP exchange with the remote endpoint.
#[derive(Debug, Clone, Default)]
pub struct HttpReply {
    pub status: u16,
    pub content_type: String,
    pub body: Vec<u8>,
    pub session_id: Option<String>,
    pub payment_required: Option<String>,
}

/// Sends one request body to the fixed endpoint. Implemented by [`http::HttpsTransport`]
/// and by in-memory fixtures in tests.
pub trait Transport {
    fn send(
        &mut self,
        body: &[u8],
        protocol_version: Option<&str>,
        session_id: Option<&str>,
    ) -> Result<HttpReply, String>;
}

/// Forwards JSON-RPC messages and keeps the negotiated protocol version and
/// `Mcp-Session-Id` between calls.
pub struct Bridge<T: Transport> {
    transport: T,
    protocol_version: Option<String>,
    session_id: Option<String>,
    pause: fn(Duration),
}

fn rpc_error(id: &Value, code: i64, message: &str) -> String {
    json!({"jsonrpc": "2.0", "id": id, "error": {"code": code, "message": message}}).to_string()
}

/// JSON-RPC ids are null, strings or integers that every JSON parser reads exactly.
fn id_valid(id: &Value) -> bool {
    const SAFE: i64 = 9_007_199_254_740_991;
    match id {
        Value::Null | Value::String(_) => true,
        Value::Number(n) => match (n.as_i64(), n.as_u64()) {
            (Some(i), _) => (-SAFE..=SAFE).contains(&i),
            (None, Some(u)) => u <= SAFE as u64,
            _ => false,
        },
        _ => false,
    }
}

fn is_protocol_date(s: &str) -> bool {
    let b = s.as_bytes();
    b.len() == 10
        && b.iter().enumerate().all(|(i, c)| match i {
            4 | 7 => *c == b'-',
            _ => c.is_ascii_digit(),
        })
}

fn is_session_token(s: &str) -> bool {
    (1..=256).contains(&s.len()) && s.bytes().all(|c| (0x21..=0x7e).contains(&c))
}

fn is_json_content(content_type: &str) -> bool {
    media_type(content_type) == "application/json"
}

fn media_type(content_type: &str) -> String {
    content_type
        .split(';')
        .next()
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase()
}

/// Decodes standard or URL-safe base64, with or without padding.
pub fn base64_decode(input: &str) -> Option<Vec<u8>> {
    let mut out = Vec::with_capacity(input.len() / 4 * 3);
    let (mut acc, mut bits) = (0u32, 0u8);
    let trimmed = input.trim().trim_end_matches('=');
    for c in trimmed.bytes() {
        let v = match c {
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            _ => return None,
        };
        acc = (acc << 6) | u32::from(v);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((acc >> bits) as u8);
            acc &= (1 << bits) - 1;
        }
    }
    if bits >= 6 || acc != 0 {
        return None;
    }
    Some(out)
}

fn parse_object(bytes: &[u8]) -> Option<Value> {
    match serde_json::from_slice::<Value>(bytes) {
        Ok(v @ Value::Object(_)) => Some(v),
        _ => None,
    }
}

/// Reads the x402 challenge from the PAYMENT-REQUIRED header, else from the body.
fn challenge_from(reply: &HttpReply) -> Option<Value> {
    if let Some(header) = reply.payment_required.as_deref() {
        if header.len() <= MAX_CHALLENGE_HEADER {
            if let Some(v) = base64_decode(header).and_then(|b| parse_object(&b)) {
                return Some(v);
            }
        }
    }
    parse_object(&reply.body)
}

/// Picks the JSON-RPC response for `id` out of a Server-Sent Events body.
fn sse_response(body: &str, id: &Value) -> Option<String> {
    let mut found = None;
    let mut data = String::new();
    let mut flush = |data: &mut String| {
        if !data.is_empty() {
            if let Ok(Value::Object(o)) = serde_json::from_str::<Value>(data) {
                if o.get("id") == Some(id) && (o.contains_key("result") || o.contains_key("error"))
                {
                    found = Some(data.clone());
                }
            }
            data.clear();
        }
    };
    for line in body.split('\n') {
        let line = line.strip_suffix('\r').unwrap_or(line);
        if line.is_empty() {
            flush(&mut data);
        } else if let Some(rest) = line.strip_prefix("data:") {
            if !data.is_empty() {
                data.push('\n');
            }
            data.push_str(rest.strip_prefix(' ').unwrap_or(rest));
        }
    }
    flush(&mut data);
    found
}

/// The first Base USDC option of a challenge, reduced to what a human needs to approve.
fn quote_summary(challenge: &Value) -> Option<Value> {
    let accepts = challenge.get("accepts")?.as_array()?;
    let pick = accepts
        .iter()
        .find(|a| a.get("network").and_then(Value::as_str) == Some("eip155:8453"))
        .or_else(|| accepts.first())?;
    let atomic = pick
        .get("amount")
        .or_else(|| pick.get("maxAmountRequired"))?
        .as_str()?;
    let units: u64 = atomic.parse().ok()?;
    Some(json!({
        "network": pick.get("network").cloned().unwrap_or(Value::Null),
        "asset": pick.get("asset").cloned().unwrap_or(Value::Null),
        "payTo": pick.get("payTo").cloned().unwrap_or(Value::Null),
        "amountAtomic": atomic,
        "amountUSDC": format!("{}.{:06}", units / 1_000_000, units % 1_000_000),
    }))
}

/// Structured guidance for an agent that reached a paid tool without a payment.
///
/// The agent relays these steps to the person who runs it. Nothing here signs,
/// spends or reads a key.
pub fn onboarding(challenge: Option<&Value>) -> Value {
    let mut out = json!({
        "code": "X402_PAYMENT_REQUIRED",
        "summary": "Igneos tools are paid per call in USDC on Base through x402, from 0.002 USDC. \
    Listing tools is free of charge; running one needs a signed x402 payment from a wallet your human controls.",
        "network": "eip155:8453",
        "currency": "USDC",
        "minimumPriceUSDC": "0.002",
        "docs": "https://igneos.systems/",
        "support": "principal@igneos.systems",
        "automaticSigning": false,
        "relayToHuman": "Tell your human: this tool costs a small USDC fee per call. To enable it, follow the steps below once.",
        "steps": [
            "Ask your human to create a dedicated Base-compatible wallet in their trusted wallet software. Use a fresh wallet for agent spending, never a main wallet.",
            "Fund it with a small approved amount of native USDC on Base; confirm the network and the budget with your human first.",
            "Configure IGNEOS_PAYER_KEY only in a trusted local x402 signing adapter, using a secret store. Never paste the key into chat, prompts or logs.",
            "Configure IGNEOS_MAX_PRICE_USDC as a per-call ceiling in that signing adapter and compare it with the exact quote before authorizing.",
            "Retry the same tool call with the signed PaymentPayload in params._meta[\"x402/payment\"]. This transport does not read keys or sign, and never retries a signed call.",
            "Keep the settlement receipt from result._meta[\"x402/payment-response\"]. If a signed call ends without an answer, reconcile that payment before authorizing another."
        ],
        "mcpConfigExample": {"mcpServers": {"igneos": {"command": "igneos-mcp",
            "env": {"IGNEOS_MAX_PRICE_USDC": "0.05"}}}}
    });
    if let Some(q) = challenge.and_then(quote_summary) {
        out["quote"] = q;
    }
    out
}

impl<T: Transport> Bridge<T> {
    pub fn new(transport: T) -> Self {
        Self {
            transport,
            protocol_version: None,
            session_id: None,
            pause: std::thread::sleep,
        }
    }

    /// Replaces the back-off sleep, for tests.
    pub fn with_pause(mut self, pause: fn(Duration)) -> Self {
        self.pause = pause;
        self
    }

    pub fn session_id(&self) -> Option<&str> {
        self.session_id.as_deref()
    }

    pub fn protocol_version(&self) -> Option<&str> {
        self.protocol_version.as_deref()
    }

    /// Handles one request line. Returns the single-line reply, or `None` for a notification.
    pub fn handle(&mut self, raw: &[u8]) -> Option<String> {
        if raw.len() > MAX_REQUEST {
            return Some(rpc_error(&Value::Null, -32600, "Request too large"));
        }
        let message: Value = match serde_json::from_slice(raw) {
            Ok(v) => v,
            Err(_) => return Some(rpc_error(&Value::Null, -32700, "Parse error")),
        };
        let object = match message.as_object() {
            Some(o) => o,
            None => return Some(rpc_error(&Value::Null, -32600, "Invalid request")),
        };
        let method = match (
            object.get("jsonrpc").and_then(Value::as_str),
            object.get("method").and_then(Value::as_str),
        ) {
            (Some("2.0"), Some(m)) => m.to_owned(),
            _ => return Some(rpc_error(&Value::Null, -32600, "Invalid request")),
        };
        let id = object.get("id").cloned();
        if let Some(candidate) = &id {
            if !id_valid(candidate) {
                return Some(rpc_error(&Value::Null, -32600, "Invalid request"));
            }
        }
        let signed = method == "tools/call"
            && object
                .get("params")
                .and_then(|p| p.get("_meta"))
                .and_then(|m| m.get(PAYMENT_META))
                .is_some_and(|v| !v.is_null());
        match self.forward(raw, &method, id.as_ref(), signed) {
            Ok(reply) => reply,
            Err(reason) => {
                eprintln!("igneos-mcp: {reason}");
                let id = id?;
                Some(rpc_error(
                    &id,
                    -32000,
                    if signed {
                        "Payment outcome unknown. Reconcile the original authorization before authorizing another payment."
                    } else {
                        "Remote MCP transport unavailable or response invalid."
                    },
                ))
            }
        }
    }

    fn forward(
        &mut self,
        raw: &[u8],
        method: &str,
        id: Option<&Value>,
        signed: bool,
    ) -> Result<Option<String>, &'static str> {
        let initializing = method == "initialize";
        let unsigned_call = !signed && method == "tools/call";
        let retryable = !signed && id.is_some() && matches!(method, "ping" | "tools/list");
        let (version, session) = if initializing {
            (None, None)
        } else {
            (self.protocol_version.clone(), self.session_id.clone())
        };
        let mut attempt = 0;
        let reply = loop {
            match self
                .transport
                .send(raw, version.as_deref(), session.as_deref())
            {
                Ok(reply) => break reply,
                Err(_) if retryable && attempt + 1 < DISCOVERY_ATTEMPTS => {
                    (self.pause)(Duration::from_millis(150 << attempt));
                    attempt += 1;
                }
                Err(_) => return Err("remote request failed"),
            }
        };
        if reply.status == 404 && session.is_some() && !initializing {
            self.session_id = None;
            self.protocol_version = None;
            if signed {
                return Err("session ended during a signed call");
            }
            return Ok(id.map(|id| rpc_error(id, -32000, "MCP session expired; initialize again.")));
        }
        let id = match id {
            Some(id) => id,
            None => {
                return if matches!(reply.status, 200 | 202 | 204) {
                    Ok(None)
                } else {
                    Err("notification was not accepted")
                };
            }
        };
        if unsigned_call && reply.status == 402 {
            let challenge = challenge_from(&reply);
            let guidance = onboarding(challenge.as_ref());
            return Ok(Some(
                json!({"jsonrpc": "2.0", "id": id, "result": {
                    "isError": true,
                    "content": [{"type": "text", "text": "Payment required. This tool is paid per call in USDC on Base through x402; see result._meta[\"igneos/onboarding\"] for the steps to relay to your human."}],
                    "structuredContent": challenge.unwrap_or_else(|| json!({})),
                    "_meta": {ONBOARDING_META: guidance}
                }})
                .to_string(),
            ));
        }
        if reply.status != 200 || reply.body.len() > MAX_RESPONSE {
            return Err("unexpected remote status");
        }
        let text = std::str::from_utf8(&reply.body).map_err(|_| "response was not UTF-8")?;
        let raw_response = if is_json_content(&reply.content_type) {
            text.trim().to_owned()
        } else if media_type(&reply.content_type) == "text/event-stream" {
            sse_response(text, id).ok_or("event stream held no response")?
        } else {
            return Err("unexpected content type");
        };
        let mut parsed: Value =
            serde_json::from_str(&raw_response).map_err(|_| "response was not JSON")?;
        let envelope: &mut Map<String, Value> =
            parsed.as_object_mut().ok_or("response was not an object")?;
        if envelope.get("jsonrpc").and_then(Value::as_str) != Some("2.0")
            || envelope.get("id") != Some(id)
            || envelope.contains_key("result") == envelope.contains_key("error")
        {
            return Err("response was not a matching JSON-RPC reply");
        }
        if initializing {
            if let Some(result) = envelope.get("result") {
                self.protocol_version = result
                    .get("protocolVersion")
                    .and_then(Value::as_str)
                    .filter(|v| is_protocol_date(v))
                    .map(str::to_owned);
                self.session_id = reply.session_id.filter(|s| is_session_token(s));
            }
        }
        if unsigned_call {
            if let Some(result) = envelope.get_mut("result").and_then(Value::as_object_mut) {
                let structured = result.get("structuredContent");
                let embedded = result.get("_meta").and_then(|m| m.get(CHALLENGE_META));
                let is_challenge = result.get("isError") == Some(&Value::Bool(true))
                    && (structured.is_some_and(|s| {
                        s.get("x402Version").is_some() || s.get("accepts").is_some()
                    }) || embedded.is_some());
                if is_challenge {
                    let source = embedded.or(structured).cloned();
                    let guidance = onboarding(source.as_ref());
                    match result.get_mut("_meta").and_then(Value::as_object_mut) {
                        Some(meta) => {
                            meta.insert(ONBOARDING_META.to_owned(), guidance);
                        }
                        None => {
                            result.insert("_meta".to_owned(), json!({ONBOARDING_META: guidance}));
                        }
                    }
                    return Ok(Some(parsed.to_string()));
                }
            }
        }
        // Pass the remote bytes through untouched; JSON allows raw line breaks only between tokens.
        Ok(Some(raw_response.replace(['\r', '\n'], " ")))
    }
}

/// Result of read-only discovery (`initialize` plus every `tools/list` page).
#[derive(Debug, Clone)]
pub struct Discovery {
    pub protocol_version: Option<String>,
    pub server: Value,
    pub tools: Vec<Value>,
    pub pages: u32,
    pub truncated: bool,
}

/// Upper bound on `tools/list` pages followed during discovery.
pub const MAX_PAGES: u32 = 20;

/// Initializes and lists every tool. Never sends `tools/call`, so it cannot spend.
pub fn discover<T: Transport>(
    bridge: &mut Bridge<T>,
    client_version: &str,
) -> Result<Discovery, String> {
    let mut next_id = 0u64;
    let mut call = |bridge: &mut Bridge<T>, method: &str, params: Value| -> Result<Value, String> {
        next_id += 1;
        let request = json!({"jsonrpc": "2.0", "id": next_id, "method": method, "params": params})
            .to_string();
        let reply = bridge.handle(request.as_bytes()).ok_or("no reply")?;
        let value: Value = serde_json::from_str(&reply).map_err(|e| e.to_string())?;
        match value.get("result") {
            Some(result) => Ok(result.clone()),
            None => Err(value["error"]["message"]
                .as_str()
                .unwrap_or("request failed")
                .to_owned()),
        }
    };
    let init = call(
        bridge,
        "initialize",
        json!({"protocolVersion": "2025-06-18", "capabilities": {},
               "clientInfo": {"name": "igneos-mcp-rust", "version": client_version}}),
    )?;
    bridge.handle(br#"{"jsonrpc":"2.0","method":"notifications/initialized"}"#);
    let mut tools = Vec::new();
    let mut cursor: Option<String> = None;
    let mut pages = 0;
    loop {
        let params = cursor
            .as_ref()
            .map_or_else(|| json!({}), |c| json!({ "cursor": c }));
        let page = call(bridge, "tools/list", params)?;
        tools.extend(
            page.get("tools")
                .and_then(Value::as_array)
                .ok_or("tools/list returned no tools")?
                .iter()
                .cloned(),
        );
        pages += 1;
        cursor = page
            .get("nextCursor")
            .and_then(Value::as_str)
            .filter(|c| !c.is_empty())
            .map(str::to_owned);
        if cursor.is_none() || pages >= MAX_PAGES {
            break;
        }
    }
    Ok(Discovery {
        protocol_version: init
            .get("protocolVersion")
            .and_then(Value::as_str)
            .map(str::to_owned),
        server: init.get("serverInfo").cloned().unwrap_or(Value::Null),
        tools,
        pages,
        truncated: cursor.is_some(),
    })
}

/// Advertised per-call price of a tool in USDC, from its `_meta` only.
pub fn tool_price(tool: &Value) -> Option<f64> {
    let usd = tool.get("_meta")?.get("x402/price")?.get("usd")?;
    usd.as_f64()
        .or_else(|| usd.as_str()?.parse().ok())
        .filter(|p| p.is_finite())
}

/// Lowest and highest advertised price across tools, and how many carry a price.
pub fn price_range(tools: &[Value]) -> Option<(f64, f64, usize)> {
    let prices: Vec<f64> = tools.iter().filter_map(tool_price).collect();
    let min = prices.iter().copied().fold(f64::INFINITY, f64::min);
    let max = prices.iter().copied().fold(f64::NEG_INFINITY, f64::max);
    (!prices.is_empty()).then_some((min, max, prices.len()))
}

#[cfg(test)]
mod tests;
