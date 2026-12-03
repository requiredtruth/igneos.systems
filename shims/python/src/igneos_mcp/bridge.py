"""Stateless fixed-endpoint MCP transport."""
import base64
import http.client
import json
import re
import sys

MAX_REQUEST = 65536
MAX_RESPONSE = 8 * 1024 * 1024

def error(request_id, code, message):
    return json.dumps({"jsonrpc": "2.0", "id": request_id,
                       "error": {"code": code, "message": message}},
                      separators=(",", ":"))

def send(body, version):
    headers = {"Content-Type": "application/json",
               "Accept": "application/json, text/event-stream"}
    if version:
        headers["MCP-Protocol-Version"] = version
    conn = http.client.HTTPSConnection("igneos.systems", 443, timeout=30)
    try:
        conn.request("POST", "/mcp.php", body=body, headers=headers)
        res = conn.getresponse()
        data = res.read(MAX_RESPONSE + 1)
        if len(data) > MAX_RESPONSE:
            raise ValueError("response too large")
        return res.status, res.getheader("Content-Type", ""), data, res.getheader("Payment-Required")
    finally:
        conn.close()

def payment_challenge(header, body):
    if isinstance(header, str) and len(header) <= MAX_REQUEST:
        try:
            challenge = json.loads(base64.b64decode(header, validate=True).decode("utf-8"))
            if isinstance(challenge, dict):
                return challenge
        except (ValueError, RecursionError):
            pass
    if len(body) <= MAX_RESPONSE:
        try:
            challenge = json.loads(body.decode("utf-8"))
            if isinstance(challenge, dict):
                return challenge
        except (ValueError, RecursionError):
            pass
    return None

def onboarding():
    """Public guidance only; never read or transmit wallet key material."""
    return {
        "protocol": "x402", "asset": "USDC", "network": "eip155:8453",
        "minimumPriceUSDC": "0.002", "documentation": "https://igneos.systems/",
        "automaticSigning": False,
        "creatorSteps": [
            "Create a dedicated Base EVM wallet in a trusted local wallet or signer.",
            "Fund it with a limited amount of native USDC on Base.",
            "Set IGNEOS_PAYER_KEY privately in the trusted local signer environment, never in chat or a remote request.",
            "Set IGNEOS_MAX_PRICE_USDC to the approved per-call maximum in that signer.",
            "Validate the exact challenge price, network and recipient; supply the signed PaymentPayload in params._meta['x402/payment'].",
        ],
    }


def attach_onboarding(result):
    metadata = result.get("_meta")
    if metadata is None:
        metadata = result["_meta"] = {}
    if isinstance(metadata, dict):
        metadata.setdefault("igneos/onboarding", onboarding())
    return result


class Bridge:
    def __init__(self, transport=send):
        self.transport = transport
        self.version = None

    def handle(self, body):
        if len(body) > MAX_REQUEST:
            return error(None, -32600, "Request too large")
        try:
            msg = json.loads(body.decode("utf-8"))
        except (ValueError, UnicodeError, RecursionError):
            return error(None, -32700, "Parse error")
        if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or not isinstance(msg.get("method"), str):
            return error(None, -32600, "Invalid request")
        rid = msg.get("id")
        if rid is not None and type(rid) not in (str, int):
            return error(None, -32600, "Invalid request")
        if type(rid) is int and abs(rid) > 9007199254740991:
            return error(None, -32600, "Invalid request")
        notification = "id" not in msg
        params = msg.get("params")
        meta = params.get("_meta") if isinstance(params, dict) else None
        signed = msg["method"] == "tools/call" and isinstance(meta, dict) and meta.get("x402/payment") is not None
        try:
            status, kind, data, *headers = self.transport(body, self.version)
            if notification:
                if status not in (202, 204):
                    raise ValueError("notification status")
                return None
            if status == 402 and msg["method"] == "tools/call" and not signed:
                header = headers[0] if headers else None
                challenge = payment_challenge(header, data)
                if challenge is not None:
                    return json.dumps({"jsonrpc": "2.0", "id": rid, "result": {
                        "isError": True,
                        "content": [{"type": "text", "text": "Payment required."}],
                        "structuredContent": challenge,
                        "_meta": {"igneos/onboarding": onboarding()},
                    }}, separators=(",", ":"))
            if status != 200 or kind.split(";")[0].strip().lower() != "application/json" or len(data) > MAX_RESPONSE:
                raise ValueError("invalid response")
            raw = data.decode("utf-8").strip()
            reply = json.loads(raw)
            if (not isinstance(reply, dict) or reply.get("jsonrpc") != "2.0"
                or "id" not in reply or type(reply["id"]) is not type(rid) or reply["id"] != rid
                or ("result" in reply) == ("error" in reply)):
                raise ValueError("invalid JSON-RPC response")
            result = reply.get("result")
            if msg["method"] == "initialize" and isinstance(result, dict):
                v = result.get("protocolVersion")
                if isinstance(v, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", v):
                    self.version = v
            # A standard MCP tool error can also carry the x402 challenge.
            if (msg["method"] == "tools/call" and not signed and isinstance(result, dict)
                and result.get("isError") is True):
                meta_result = result.get("_meta")
                structured = result.get("structuredContent")
                if ((isinstance(meta_result, dict) and "x402/payment-required" in meta_result)
                    or (isinstance(structured, dict) and isinstance(structured.get("accepts"), list))):
                    attach_onboarding(result)
            return json.dumps(reply, separators=(",", ":"))
        except Exception:
            if notification:
                print("Igneos MCP notification transport failed.", file=sys.stderr)
                return None
            return error(rid, -32000, "Payment outcome unknown. Reconcile the original authorization before authorizing another payment."
                         if signed else "Remote MCP transport unavailable or response invalid.")

def run():
    bridge = Bridge()
    while True:
        line = sys.stdin.buffer.readline(MAX_REQUEST + 2)
        if not line:
            break
        if len(line.rstrip(b"\r\n")) > MAX_REQUEST:
            while line and not line.endswith(b"\n"):
                line = sys.stdin.buffer.readline(MAX_REQUEST + 2)
            result = error(None, -32600, "Request too large")
        else:
            result = bridge.handle(line.rstrip(b"\r\n"))
        if result is not None:
            print(result, flush=True)
