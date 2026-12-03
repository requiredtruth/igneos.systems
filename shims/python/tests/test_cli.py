import io
import json
import tempfile
import unittest
from pathlib import Path

from igneos_mcp import cli
from igneos_mcp.bridge import Bridge


def response(message):
    return 200, "application/json", json.dumps(message, separators=(",", ":")).encode()


def paged_transport(methods):
    def transport(body, version):
        req = json.loads(body)
        methods.append(req["method"])
        if "id" not in req:
            return 202, "", b""
        if req["method"] == "initialize":
            result = {"protocolVersion": "2025-11-25", "serverInfo": {"name": "fixture"}}
        elif req.get("params", {}).get("cursor") == "p2":
            result = {"tools": [{"name": "b", "_meta": {"x402/price": {"usd": "0.020"}}}]}
        else:
            result = {"tools": [{"name": "a", "_meta": {"x402/price": {"usd": "0.002"}}}], "nextCursor": "p2"}
        return response({"jsonrpc": "2.0", "id": req["id"], "result": result})
    return transport


class CliTests(unittest.TestCase):
    def test_discovery_follows_cursors_without_tool_calls(self):
        methods = []
        data = cli.discover(Bridge(paged_transport(methods)))
        self.assertEqual([t["name"] for t in data["tools"]], ["a", "b"])
        self.assertEqual((data["pages"], data["truncated"]), (2, False))
        self.assertNotIn("tools/call", methods)
        self.assertEqual(cli.price_range(data["tools"]), {"minUSDC": "0.002", "maxUSDC": "0.020", "priced": 2})

    def test_doctor_reports_health_and_no_paid_probe(self):
        out = io.StringIO()
        code = cli.main(["--doctor"], out=out, env={},
                        discover_fn=lambda: cli.discover(Bridge(paged_transport([]))))
        report = json.loads(out.getvalue())
        self.assertEqual(code, 0)
        self.assertEqual((report["toolCount"], report["paidProbe"], report["paymentConfigured"]), (2, False, False))

    def test_check_wallet_never_prints_the_key(self):
        out = io.StringIO()
        cli.main(["--check-wallet"], out=out, env={"IGNEOS_PAYER_KEY": "0xSECRETFIXTURE", "IGNEOS_MAX_PRICE_USDC": "0.05"})
        self.assertNotIn("SECRETFIXTURE", out.getvalue())
        report = json.loads(out.getvalue())
        self.assertTrue(report["payerKeyConfigured"])
        self.assertFalse(report["transportSigns"])
        self.assertEqual(report["priceCeilingUSDC"], "0.05")
        self.assertEqual(len(report["onboarding"]["creatorSteps"]), 5)

    def test_unknown_flag_and_failure_exit_codes(self):
        err = io.StringIO()
        self.assertEqual(cli.main(["--doctor", "--bogus"], err=err), 2)
        def broken():
            raise RuntimeError("offline")
        self.assertEqual(cli.main(["--doctor"], out=io.StringIO(), err=err, discover_fn=broken), 1)
        self.assertIn("offline", err.getvalue())

    def test_cache_expires_and_rejects_garbage(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "sub" / "tools.json"
            cli.write_cache({"fetchedAt": 1000.0, "tools": []}, path)
            self.assertIsNotNone(cli.read_cache(path, now=1100.0))
            self.assertIsNone(cli.read_cache(path, now=1000.0 + cli.CACHE_TTL + 1))
            path.write_text("not json")
            self.assertIsNone(cli.read_cache(path))

    def test_only_unsigned_discovery_is_retried_with_backoff(self):
        calls, sleeps = [], []
        def flaky(body, version):
            calls.append(json.loads(body)["method"])
            if len(calls) == 1:
                raise OSError("temporary")
            return response({"jsonrpc": "2.0", "id": 1, "result": {"tools": []}})
        bridge = Bridge(flaky)
        bridge.sleep = sleeps.append
        self.assertIn("result", json.loads(bridge.handle(b'{"jsonrpc":"2.0","id":1,"method":"tools/list"}')))
        self.assertEqual((len(calls), sleeps), (2, [0.15]))
        signed_calls = []
        def down(body, version):
            signed_calls.append(1)
            raise OSError("down")
        bridge = Bridge(down)
        bridge.sleep = sleeps.append
        reply = json.loads(bridge.handle(json.dumps({"jsonrpc": "2.0", "id": 2, "method": "tools/call",
            "params": {"name": "x", "_meta": {"x402/payment": {"fixture": True}}}}).encode()))
        self.assertEqual(len(signed_calls), 1)
        self.assertIn("outcome unknown", reply["error"]["message"])


if __name__ == "__main__":
    unittest.main()
