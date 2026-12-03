use super::*;
use std::cell::RefCell;
use std::collections::VecDeque;
use std::rc::Rc;

type Sent = (String, Option<String>, Option<String>);

/// Scripted transport: pops one scripted outcome per send and records what was sent.
#[derive(Clone, Default)]
struct Fake {
    script: Rc<RefCell<VecDeque<Result<HttpReply, String>>>>,
    sent: Rc<RefCell<Vec<Sent>>>,
}

impl Fake {
    fn push(&self, outcome: Result<HttpReply, String>) -> &Self {
        self.script.borrow_mut().push_back(outcome);
        self
    }
    fn sends(&self) -> usize {
        self.sent.borrow().len()
    }
}

impl Transport for Fake {
    fn send(
        &mut self,
        body: &[u8],
        version: Option<&str>,
        session: Option<&str>,
    ) -> Result<HttpReply, String> {
        self.sent.borrow_mut().push((
            String::from_utf8_lossy(body).into_owned(),
            version.map(str::to_owned),
            session.map(str::to_owned),
        ));
        self.script
            .borrow_mut()
            .pop_front()
            .unwrap_or_else(|| Err("script exhausted".into()))
    }
}

fn ok(body: &str) -> Result<HttpReply, String> {
    Ok(HttpReply {
        status: 200,
        content_type: "application/json; charset=utf-8".into(),
        body: body.as_bytes().to_vec(),
        ..Default::default()
    })
}

fn bridge(fake: &Fake) -> Bridge<Fake> {
    Bridge::new(fake.clone()).with_pause(|_| {})
}

fn parse(line: Option<String>) -> Value {
    serde_json::from_str(&line.expect("a reply")).expect("valid JSON")
}

const CHALLENGE: &str = r#"{"x402Version":2,"error":"payment_required","accepts":[{"scheme":"exact","network":"eip155:8453","amount":"5000","asset":"0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913","payTo":"0x505C88E6Dfa6e54b8851939dBEb5303c2080f816"}]}"#;

fn base64(input: &[u8]) -> String {
    const T: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::new();
    for chunk in input.chunks(3) {
        let n = chunk
            .iter()
            .enumerate()
            .fold(0u32, |a, (i, b)| a | (u32::from(*b) << (16 - 8 * i)));
        for i in 0..4 {
            out.push(if i <= chunk.len() {
                T[((n >> (18 - 6 * i)) & 63) as usize] as char
            } else {
                '='
            });
        }
    }
    out
}

#[test]
fn rejects_malformed_input_without_contacting_the_server() {
    let fake = Fake::default();
    let mut b = bridge(&fake);
    assert_eq!(parse(b.handle(b"bad"))["error"]["code"], -32700);
    assert_eq!(parse(b.handle(b"NaN"))["error"]["code"], -32700);
    assert_eq!(parse(b.handle(b"[]"))["error"]["code"], -32600);
    assert_eq!(
        parse(b.handle(br#"{"jsonrpc":"1.0","id":1,"method":"ping"}"#))["error"]["code"],
        -32600
    );
    assert_eq!(
        parse(b.handle(br#"{"jsonrpc":"2.0","id":1.5,"method":"ping"}"#))["error"]["code"],
        -32600
    );
    assert_eq!(
        parse(b.handle(br#"{"jsonrpc":"2.0","id":{},"method":"ping"}"#))["error"]["code"],
        -32600
    );
    assert_eq!(
        parse(b.handle(&vec![b' '; MAX_REQUEST + 1]))["error"]["message"],
        "Request too large"
    );
    assert_eq!(fake.sends(), 0);
}

#[test]
fn passes_remote_bytes_through_unchanged() {
    let fake = Fake::default();
    let remote = "{\"jsonrpc\":\"2.0\",\"id\":\"a\",\n \"result\":{\"z\":1,\"a\":1.50,\"_meta\":{\"x402/payment-response\":{\"transaction\":\"0xabc\"}}}}";
    fake.push(ok(remote));
    let line = bridge(&fake).handle(br#"{"jsonrpc":"2.0","id":"a","method":"tools/call","params":{"name":"t","_meta":{"x402/payment":{"x":1}}}}"#).unwrap();
    assert_eq!(line, remote.replace('\n', " "));
    assert!(!line.contains('\n'));
    assert!(line.contains("1.50"), "number formatting must be preserved");
}

#[test]
fn carries_negotiated_version_and_session_after_initialize() {
    let fake = Fake::default();
    fake.push(Ok(HttpReply {
        status: 200,
        content_type: "application/json".into(),
        body: br#"{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-06-18","serverInfo":{"name":"s"}}}"#.to_vec(),
        session_id: Some("sess-1".into()),
        payment_required: None,
    }));
    fake.push(ok(r#"{"jsonrpc":"2.0","id":2,"result":{}}"#));
    let mut b = bridge(&fake);
    b.handle(br#"{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}"#);
    b.handle(br#"{"jsonrpc":"2.0","id":2,"method":"ping"}"#);
    let sent = fake.sent.borrow();
    assert_eq!((sent[0].1.clone(), sent[0].2.clone()), (None, None));
    assert_eq!(
        (sent[1].1.as_deref(), sent[1].2.as_deref()),
        (Some("2025-06-18"), Some("sess-1"))
    );
}

#[test]
fn ignores_unsafe_session_and_version_values() {
    let fake = Fake::default();
    fake.push(Ok(HttpReply {
        status: 200,
        content_type: "application/json".into(),
        body: br#"{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"latest\r\nX: y"}}"#.to_vec(),
        session_id: Some("bad value\r\nInjected: 1".into()),
        payment_required: None,
    }));
    let mut b = bridge(&fake);
    b.handle(br#"{"jsonrpc":"2.0","id":1,"method":"initialize"}"#);
    assert_eq!((b.protocol_version(), b.session_id()), (None, None));
}

#[test]
fn expired_session_asks_the_client_to_initialize_again() {
    let fake = Fake::default();
    fake.push(Ok(HttpReply {
        status: 200,
        content_type: "application/json".into(),
        body: br#"{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-06-18"}}"#.to_vec(),
        session_id: Some("s".into()),
        payment_required: None,
    }));
    fake.push(Ok(HttpReply {
        status: 404,
        ..Default::default()
    }));
    let mut b = bridge(&fake);
    b.handle(br#"{"jsonrpc":"2.0","id":1,"method":"initialize"}"#);
    let reply = parse(b.handle(br#"{"jsonrpc":"2.0","id":2,"method":"tools/list"}"#));
    assert_eq!(
        reply["error"]["message"],
        "MCP session expired; initialize again."
    );
    assert_eq!(b.session_id(), None);
}

#[test]
fn retries_unsigned_discovery_with_backoff() {
    let fake = Fake::default();
    fake.push(Err("reset".into()))
        .push(Err("reset".into()))
        .push(ok(r#"{"jsonrpc":"2.0","id":7,"result":{"tools":[]}}"#));
    let reply = parse(bridge(&fake).handle(br#"{"jsonrpc":"2.0","id":7,"method":"tools/list"}"#));
    assert!(reply["result"]["tools"].is_array());
    assert_eq!(fake.sends(), 3);
}

#[test]
fn never_retries_a_signed_call_and_reports_unknown_outcome() {
    let fake = Fake::default();
    fake.push(Err("reset".into()))
        .push(ok(r#"{"jsonrpc":"2.0","id":9,"result":{}}"#));
    let reply = parse(bridge(&fake).handle(br#"{"jsonrpc":"2.0","id":9,"method":"tools/call","params":{"name":"t","_meta":{"x402/payment":{"payload":"signed"}}}}"#));
    assert!(reply["error"]["message"]
        .as_str()
        .unwrap()
        .starts_with("Payment outcome unknown"));
    assert_eq!(fake.sends(), 1);
}

#[test]
fn never_retries_an_unsigned_tool_call() {
    let fake = Fake::default();
    fake.push(Err("reset".into()));
    let reply = parse(
        bridge(&fake)
            .handle(br#"{"jsonrpc":"2.0","id":9,"method":"tools/call","params":{"name":"t"}}"#),
    );
    assert_eq!(reply["error"]["code"], -32000);
    assert_eq!(fake.sends(), 1);
}

#[test]
fn http_402_becomes_structured_onboarding_with_the_exact_quote() {
    let fake = Fake::default();
    fake.push(Ok(HttpReply {
        status: 402,
        content_type: "application/json".into(),
        body: b"{}".to_vec(),
        session_id: None,
        payment_required: Some(base64(CHALLENGE.as_bytes())),
    }));
    let reply = parse(
        bridge(&fake)
            .handle(br#"{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"t"}}"#),
    );
    let result = &reply["result"];
    assert_eq!(result["isError"], true);
    assert_eq!(
        result["structuredContent"],
        serde_json::from_str::<Value>(CHALLENGE).unwrap()
    );
    let guide = &result["_meta"]["igneos/onboarding"];
    assert_eq!(guide["code"], "X402_PAYMENT_REQUIRED");
    assert_eq!(guide["automaticSigning"], false);
    assert_eq!(guide["quote"]["amountUSDC"], "0.005000");
    assert_eq!(
        guide["quote"]["payTo"],
        "0x505C88E6Dfa6e54b8851939dBEb5303c2080f816"
    );
    let steps = guide["steps"].to_string();
    assert!(steps.contains("IGNEOS_PAYER_KEY") && steps.contains("IGNEOS_MAX_PRICE_USDC"));
    assert_eq!(guide["docs"], "https://igneos.systems/");
}

#[test]
fn http_402_challenge_is_read_from_the_body_when_the_header_is_absent() {
    let fake = Fake::default();
    fake.push(Ok(HttpReply {
        status: 402,
        content_type: "application/json".into(),
        body: CHALLENGE.as_bytes().to_vec(),
        ..Default::default()
    }));
    let reply = parse(
        bridge(&fake)
            .handle(br#"{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"t"}}"#),
    );
    assert_eq!(reply["result"]["structuredContent"]["x402Version"], 2);
}

#[test]
fn in_band_challenge_keeps_remote_fields_and_gains_onboarding() {
    let fake = Fake::default();
    let remote = format!(
        r#"{{"jsonrpc":"2.0","id":4,"result":{{"isError":true,"content":[{{"type":"text","text":"pay"}}],"structuredContent":{CHALLENGE},"_meta":{{"x402/payment-required":{CHALLENGE},"keep":1}}}}}}"#
    );
    fake.push(ok(&remote));
    let reply = parse(
        bridge(&fake)
            .handle(br#"{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"t"}}"#),
    );
    let meta = &reply["result"]["_meta"];
    assert_eq!(meta["keep"], 1);
    assert_eq!(
        meta["x402/payment-required"]["accepts"][0]["amount"],
        "5000"
    );
    assert_eq!(meta["igneos/onboarding"]["quote"]["network"], "eip155:8453");
    assert_eq!(reply["result"]["content"][0]["text"], "pay");
}

#[test]
fn signed_402_is_not_rewritten_into_onboarding() {
    let fake = Fake::default();
    fake.push(Ok(HttpReply {
        status: 402,
        content_type: "application/json".into(),
        body: CHALLENGE.as_bytes().to_vec(),
        ..Default::default()
    }));
    let reply = parse(bridge(&fake).handle(br#"{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"t","_meta":{"x402/payment":{"p":1}}}}"#));
    assert!(reply["error"]["message"]
        .as_str()
        .unwrap()
        .starts_with("Payment outcome unknown"));
}

#[test]
fn rejects_mismatched_or_malformed_replies() {
    for body in [
        r#"{"jsonrpc":"2.0","id":2,"result":{}}"#,
        r#"{"jsonrpc":"2.0","id":1,"result":{},"error":{}}"#,
        r#"{"jsonrpc":"2.0","id":1}"#,
        r#"{"id":1,"result":{}}"#,
        r#"[1]"#,
        r#"{"jsonrpc":"2.0","id":1,"result":NaN}"#,
    ] {
        let fake = Fake::default();
        fake.push(ok(body));
        let reply = parse(bridge(&fake).handle(br#"{"jsonrpc":"2.0","id":1,"method":"ping"}"#));
        assert_eq!(reply["error"]["code"], -32000, "{body}");
    }
    let fake = Fake::default();
    fake.push(Ok(HttpReply {
        status: 200,
        content_type: "text/html".into(),
        body: b"<html>".to_vec(),
        ..Default::default()
    }));
    assert_eq!(
        parse(bridge(&fake).handle(br#"{"jsonrpc":"2.0","id":1,"method":"ping"}"#))["error"]
            ["code"],
        -32000
    );
}

#[test]
fn notifications_produce_no_output() {
    let fake = Fake::default();
    fake.push(Ok(HttpReply {
        status: 202,
        ..Default::default()
    }))
    .push(Err("down".into()));
    let mut b = bridge(&fake);
    assert_eq!(
        b.handle(br#"{"jsonrpc":"2.0","method":"notifications/initialized"}"#),
        None
    );
    assert_eq!(
        b.handle(br#"{"jsonrpc":"2.0","method":"notifications/cancelled"}"#),
        None
    );
}

#[test]
fn reads_the_matching_reply_from_an_event_stream() {
    let fake = Fake::default();
    let stream = "event: message\ndata: {\"jsonrpc\":\"2.0\",\"method\":\"notifications/progress\",\"params\":{}}\n\nevent: message\r\ndata: {\"jsonrpc\":\"2.0\",\"id\":6,\r\ndata: \"result\":{\"ok\":true}}\r\n\r\n";
    fake.push(Ok(HttpReply {
        status: 200,
        content_type: "text/event-stream".into(),
        body: stream.as_bytes().to_vec(),
        ..Default::default()
    }));
    let reply = parse(bridge(&fake).handle(br#"{"jsonrpc":"2.0","id":6,"method":"tools/list"}"#));
    assert_eq!(reply["result"]["ok"], true);
}

#[test]
fn discovery_follows_every_page_and_never_calls_a_tool() {
    let fake = Fake::default();
    fake.push(ok(r#"{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-06-18","serverInfo":{"name":"igneos"}}}"#));
    fake.push(Ok(HttpReply {
        status: 202,
        ..Default::default()
    }));
    fake.push(ok(r#"{"jsonrpc":"2.0","id":2,"result":{"tools":[{"name":"a","_meta":{"x402/price":{"usd":"0.002"}}}],"nextCursor":"n"}}"#));
    fake.push(ok(r#"{"jsonrpc":"2.0","id":3,"result":{"tools":[{"name":"b","_meta":{"x402/price":{"usd":0.08}}}]}}"#));
    let mut b = bridge(&fake);
    let found = discover(&mut b, "0.0.0").unwrap();
    assert_eq!(
        (found.tools.len(), found.pages, found.truncated),
        (2, 2, false)
    );
    assert_eq!(price_range(&found.tools), Some((0.002, 0.08, 2)));
    assert!(fake
        .sent
        .borrow()
        .iter()
        .all(|(body, _, _)| !body.contains("tools/call")));
    assert!(fake.sent.borrow()[3].0.contains(r#""cursor":"n""#));
}

#[test]
fn stdio_loop_frames_lines_and_keeps_stdout_clean() {
    let fake = Fake::default();
    fake.push(ok(r#"{"jsonrpc":"2.0","id":1,"result":{}}"#));
    let mut b = bridge(&fake);
    let mut input = Vec::new();
    input.extend_from_slice(b"\r\n");
    input.extend_from_slice(b"{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"ping\"}\r\n");
    input.extend_from_slice(&vec![b'x'; MAX_REQUEST + 10]);
    input.extend_from_slice(b"\nbad");
    let mut output = Vec::new();
    cli::serve(&mut b, &input[..], &mut output).unwrap();
    let lines: Vec<Value> = String::from_utf8(output)
        .unwrap()
        .lines()
        .map(|l| serde_json::from_str(l).unwrap())
        .collect();
    assert_eq!(lines.len(), 3);
    assert_eq!(lines[0]["result"], json!({}));
    assert_eq!(lines[1]["error"]["message"], "Request too large");
    assert_eq!(lines[2]["error"]["code"], -32700);
}

#[test]
fn base64_accepts_both_alphabets_and_rejects_garbage() {
    assert_eq!(base64_decode("aGVsbG8=").unwrap(), b"hello");
    assert_eq!(base64_decode("aGVsbG8").unwrap(), b"hello");
    assert_eq!(
        base64_decode("-_-_").unwrap(),
        base64_decode("+/+/").unwrap()
    );
    assert!(base64_decode("a b").is_none());
    assert!(base64_decode("a").is_none());
}

#[test]
fn wallet_report_never_echoes_the_key() {
    std::env::set_var("IGNEOS_PAYER_KEY", "0xSECRETVALUE");
    std::env::set_var("IGNEOS_MAX_PRICE_USDC", "0.05");
    let report = cli::wallet_report();
    std::env::remove_var("IGNEOS_PAYER_KEY");
    std::env::remove_var("IGNEOS_MAX_PRICE_USDC");
    assert_eq!(report["payerKeyConfigured"], true);
    assert_eq!(report["priceCeilingValid"], true);
    assert_eq!(report["transportSigns"], false);
    assert!(!report.to_string().contains("SECRETVALUE"));
}
