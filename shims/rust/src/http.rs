//! HTTPS transport to the fixed Igneos endpoint. No redirects, bounded reads, one deadline.

use crate::{HttpReply, Transport, ENDPOINT, MAX_RESPONSE};
use std::io::Read;
use std::time::Duration;

/// Whole-request deadline.
pub const DEADLINE: Duration = Duration::from_secs(30);

pub struct HttpsTransport {
    agent: ureq::Agent,
}

impl HttpsTransport {
    pub fn new() -> Self {
        let agent = ureq::AgentBuilder::new()
            .timeout(DEADLINE)
            .redirects(0)
            // Honour the operator's own HTTPS_PROXY; the destination stays fixed.
            .try_proxy_from_env(true)
            .user_agent(concat!("igneos-mcp-rust/", env!("CARGO_PKG_VERSION")))
            .build();
        Self { agent }
    }
}

impl Default for HttpsTransport {
    fn default() -> Self {
        Self::new()
    }
}

impl Transport for HttpsTransport {
    fn send(
        &mut self,
        body: &[u8],
        protocol_version: Option<&str>,
        session_id: Option<&str>,
    ) -> Result<HttpReply, String> {
        let mut request = self
            .agent
            .post(ENDPOINT)
            .set("Content-Type", "application/json")
            .set("Accept", "application/json, text/event-stream");
        if let Some(version) = protocol_version {
            request = request.set("MCP-Protocol-Version", version);
        }
        if let Some(session) = session_id {
            request = request.set("Mcp-Session-Id", session);
        }
        let response = match request.send_bytes(body) {
            Ok(response) => response,
            // 4xx and 5xx still carry a body the bridge must inspect (402 quotes, 404 expired sessions).
            Err(ureq::Error::Status(_, response)) => response,
            Err(ureq::Error::Transport(error)) => return Err(error.to_string()),
        };
        let status = response.status();
        let content_type = response.header("content-type").unwrap_or("").to_owned();
        let session_id = response.header("mcp-session-id").map(str::to_owned);
        let payment_required = response.header("payment-required").map(str::to_owned);
        let mut bytes = Vec::new();
        response
            .into_reader()
            .take(MAX_RESPONSE as u64 + 1)
            .read_to_end(&mut bytes)
            .map_err(|e| e.to_string())?;
        if bytes.len() > MAX_RESPONSE {
            return Err("response too large".to_owned());
        }
        Ok(HttpReply {
            status,
            content_type,
            body: bytes,
            session_id,
            payment_required,
        })
    }
}
