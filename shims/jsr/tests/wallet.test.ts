import assert from "node:assert/strict";
import { test } from "node:test";
import { BASE_RPC, BASE_USDC } from "../src/constants.ts";
import type { FetchLike } from "../src/transport.ts";
import { balanceOfCallData, checkWallet, readUsdcBalance } from "../src/wallet.ts";
import { envOf } from "./helpers.ts";

const ADDRESS = "0xAbCdEf0123456789abcdef0123456789ABCDEF01";

function rpc(value: unknown, status = 200): { fetch: FetchLike; calls: { input: string; init: RequestInit }[] } {
  const calls: { input: string; init: RequestInit }[] = [];
  return {
    calls,
    fetch: (input, init) => (calls.push({ input, init }), Promise.resolve(new Response(typeof value === "string" ? value : JSON.stringify(value), { status }))),
  };
}

test("balanceOf call data is the selector plus the padded address", () => {
  assert.equal(balanceOfCallData(ADDRESS), "0x70a08231000000000000000000000000abcdef0123456789abcdef0123456789abcdef01");
});

test("the balance is read with one eth_call to the Base USDC contract", async () => {
  const { fetch, calls } = rpc({ jsonrpc: "2.0", id: 1, result: "0x" + (12_345_678).toString(16).padStart(64, "0") });
  assert.equal(await readUsdcBalance(ADDRESS, fetch), 12_345_678n);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].input, BASE_RPC);
  assert.equal(calls[0].init.redirect, "manual");
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), {
    jsonrpc: "2.0",
    id: 1,
    method: "eth_call",
    params: [{ to: BASE_USDC, data: balanceOfCallData(ADDRESS) }, "latest"],
  });
});

test("an unexpected balance answer is an error, never a guess", async () => {
  await assert.rejects(readUsdcBalance("0x1234", rpc({}).fetch), /not a valid address/);
  await assert.rejects(readUsdcBalance(ADDRESS, rpc({ result: "0x" }).fetch), /returned no balance/);
  await assert.rejects(readUsdcBalance(ADDRESS, rpc({ error: { code: -32000 } }).fetch), /returned no balance/);
  await assert.rejects(readUsdcBalance(ADDRESS, rpc({ result: "0x0" }, 429).fetch), /HTTP 429/);
  await assert.rejects(readUsdcBalance(ADDRESS, rpc("x".repeat(5000)).fetch), /too large/);
  await assert.rejects(readUsdcBalance(ADDRESS, rpc("<html>").fetch));
});

test("without an address no balance is read or claimed", async () => {
  const { fetch, calls } = rpc({});
  const report = await checkWallet(envOf(), fetch);
  assert.equal(calls.length, 0);
  assert.equal(report.payerKeyConfigured, false);
  assert.equal(report.payerAddressValid, null);
  assert.equal(report.balanceVerified, false);
  assert.equal(report.usdcBalance, null);
  assert.equal(report.transportSigns, false);
  assert.match(report.balanceNote, /No balance was checked\.$/);
  assert.equal(report.onboarding.stage, "setup");
  assert.equal(report.priceCeilingValid, null);
});

test("a funded wallet is reported with the calls it covers", async () => {
  const { fetch } = rpc({ result: "0x" + (2_500_000).toString(16) });
  const report = await checkWallet(envOf({ IGNEOS_PAYER_ADDRESS: ` ${ADDRESS} `, IGNEOS_PAYER_KEY: "configured", IGNEOS_MAX_PRICE_USDC: "0.05" }), fetch);
  assert.equal(report.payerKeyConfigured, true);
  assert.equal(report.priceCeilingUSDC, "0.05");
  assert.equal(report.priceCeilingValid, true);
  assert.equal(report.payerAddress, ADDRESS);
  assert.equal(report.balanceVerified, true);
  assert.equal(report.usdcBalance, "2.5");
  assert.equal(report.balanceNetwork, "eip155:8453");
  assert.equal(report.callsAtMinimumPrice, "1250");
});

test("an empty wallet and an unreachable balance endpoint are reported plainly", async () => {
  const empty = await checkWallet(envOf({ IGNEOS_PAYER_ADDRESS: ADDRESS }), rpc({ result: "0x0" }).fetch);
  assert.equal(empty.balanceVerified, true);
  assert.equal(empty.usdcBalance, "0");
  assert.match(empty.balanceNote, /holds no USDC on Base/);
  const down = await checkWallet(envOf({ IGNEOS_PAYER_ADDRESS: ADDRESS }), () => Promise.reject(new TypeError("offline")));
  assert.equal(down.balanceVerified, false);
  assert.equal(down.usdcBalance, null);
  assert.match(down.balanceNote, /could not be read/);
});

test("a private key pasted as the address is rejected, not echoed and not sent", async () => {
  const secret = "0x" + "5e".repeat(32);
  const { fetch, calls } = rpc({});
  const report = await checkWallet(envOf({ IGNEOS_PAYER_ADDRESS: secret, IGNEOS_PAYER_KEY: secret, IGNEOS_MAX_PRICE_USDC: "many" }), fetch);
  assert.equal(calls.length, 0);
  assert.equal(report.payerAddressValid, false);
  assert.equal(report.payerAddress, null);
  assert.equal(report.priceCeilingValid, false);
  assert.match(report.balanceNote, /Never put a private key in it\./);
  assert.equal(JSON.stringify(report).includes(secret), false);
  assert.equal(JSON.stringify(report).includes("5e5e"), false);
});
