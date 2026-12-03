"""Stateless fixed-endpoint MCP transport."""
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
        return res.status, res.getheader("Content-Type", ""), data
    finally:
        conn.close()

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
            status, kind, data = self.transport(body, self.version)
            if notification:
                if status not in (202, 204):
                    raise ValueError("notification status")
                return None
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
            # MCP stdio requires one message per line, even when HTTP JSON is formatted.
            return re.sub(r"[\r\n]", "", raw)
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
