import json
import unittest
from igneos_mcp.bridge import Bridge, MAX_REQUEST

def response(message):
    return 200, "application/json", json.dumps(message, separators=(",", ":")).encode()

class BridgeTests(unittest.TestCase):
    def test_metadata_preservation(self):
        calls = []
        def transport(body, version):
            req = json.loads(body)
            calls.append((req, version))
            if req["method"] == "initialize":
                result = {"protocolVersion": "2025-11-25"}
            elif req["method"] == "tools/list":
                result = {"tools": [{"name": "test", "inputSchema": {"type": "object"}, "_meta": {"x402/price": "0.002"}}]}
            elif req.get("params", {}).get("_meta"):
                result = {"structuredContent": {"value": 42}, "_meta": {"x402/payment-response": {"success": True, "transaction": "fixture"}}}
            else:
                result = {"isError": True, "structuredContent": {"x402Version": 2, "accepts": [{"amount": "2000"}]}}
            return response({"jsonrpc": "2.0", "id": req["id"], "result": result})
        bridge = Bridge(transport)
        def call(i, method, params):
            return json.loads(bridge.handle(json.dumps({"jsonrpc":"2.0", "id":i, "method":method, "params":params}).encode()))
        call(1, "initialize", {})
        self.assertEqual(call(2, "tools/list", {})["result"]["tools"][0]["_meta"]["x402/price"], "0.002")
        self.assertEqual(calls[1][1], "2025-11-25")
        self.assertEqual(call(3, "tools/call", {"name":"test"})["result"]["structuredContent"]["accepts"][0]["amount"], "2000")
        payment = {"x402Version":2, "fixture":"offline"}
        receipt = call(4, "tools/call", {"name":"test", "_meta":{"x402/payment":payment}})
        self.assertEqual(calls[3][0]["params"]["_meta"]["x402/payment"], payment)
        self.assertTrue(receipt["result"]["_meta"]["x402/payment-response"]["success"])
    def test_signed_no_retry(self):
        calls = []
        def transport(body, version):
            calls.append(body)
            raise OSError("fixture")
        result = Bridge(transport).handle(b'{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"_meta":{"x402/payment":{"fixture":true}}}}')
        self.assertEqual(len(calls), 1)
        self.assertIn("outcome unknown", json.loads(result)["error"]["message"])
    def test_invalid_notification_and_redirect(self):
        bridge = Bridge(lambda body, version: (202, "", b""))
        self.assertIsNone(bridge.handle(b'{"jsonrpc":"2.0","method":"notifications/initialized"}'))
        self.assertEqual(json.loads(bridge.handle(b"bad"))["error"]["code"], -32700)
        self.assertEqual(json.loads(bridge.handle(b"x"*(MAX_REQUEST+1)))["error"]["code"], -32600)
        bridge = Bridge(lambda body, version: (302, "", b""))
        self.assertEqual(json.loads(bridge.handle(b'{"jsonrpc":"2.0","id":1,"method":"ping"}'))["error"]["code"], -32000)

    def test_pretty_http_response_becomes_one_stdio_line(self):
        message = {"jsonrpc": "2.0", "id": 7, "result": {"text": "one\ntwo", "_meta": {"x402/price": "0.002"}}}
        bridge = Bridge(lambda *_: (200, "application/json", json.dumps(message, indent=2).encode()))
        raw = bridge.handle(b'{"jsonrpc":"2.0","id":7,"method":"tools/list"}')
        self.assertNotIn("\n", raw)
        self.assertEqual(json.loads(raw), message)
