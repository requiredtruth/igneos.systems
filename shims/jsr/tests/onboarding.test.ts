import assert from "node:assert/strict";
import { test } from "node:test";
import {
  atomicToUSDC,
  buildOnboarding,
  isChallenge,
  onboardingEnabled,
  onboardingText,
  paymentOptions,
  priceCeiling,
  usdcToAtomic,
} from "../src/onboarding.ts";
import { CHALLENGE, envOf } from "./helpers.ts";

test("USDC amounts convert without floating point", () => {
  assert.equal(atomicToUSDC("2000"), "0.002");
  assert.equal(atomicToUSDC("100000"), "0.1");
  assert.equal(atomicToUSDC("1000000"), "1");
  assert.equal(atomicToUSDC("1234567"), "1.234567");
  assert.equal(atomicToUSDC("0"), "0");
  assert.equal(atomicToUSDC("123456789012345678901234567890"), "123456789012345678901234.56789");
  assert.equal(atomicToUSDC("1.5"), null);
  assert.equal(atomicToUSDC("-1"), null);
  assert.equal(usdcToAtomic("0.002"), 2000n);
  assert.equal(usdcToAtomic(" 0.05 "), 50000n);
  assert.equal(usdcToAtomic("3"), 3000000n);
  assert.equal(usdcToAtomic("0.000001"), 1n);
  for (const bad of ["", "0", "0.0", "0.0000001", "1e3", "-1", "$1", "1,5", ".5", "abc"]) assert.equal(usdcToAtomic(bad), null, bad);
});

test("the price ceiling is unset, valid or invalid", () => {
  assert.equal(priceCeiling(envOf()), null);
  assert.equal(priceCeiling(envOf({ IGNEOS_MAX_PRICE_USDC: "  " })), null);
  assert.deepEqual(priceCeiling(envOf({ IGNEOS_MAX_PRICE_USDC: " 0.05 " })), { text: "0.05", atomic: 50000n });
  assert.equal(priceCeiling(envOf({ IGNEOS_MAX_PRICE_USDC: "cheap" })), "invalid");
});

test("challenges are recognised and their options read", () => {
  assert.equal(isChallenge(CHALLENGE), true);
  assert.equal(isChallenge({ accepts: [] }), false);
  assert.equal(isChallenge({ accepts: [{}] }), false);
  assert.equal(isChallenge(null), false);
  const options = paymentOptions({
    accepts: [...CHALLENGE.accepts, { network: "x" }, null, { network: "n", asset: "a", payTo: "p", maxAmountRequired: "10" }, {
      network: "n",
      asset: "a",
      payTo: "p",
      amount: "1.5",
    }],
  });
  assert.deepEqual(options.map((o) => [o.networkName, o.amountUSDC]), [["Base", "0.005"], ["Polygon", "0.005"], ["n", "0.00001"]]);
  assert.deepEqual(paymentOptions("nope"), []);
});

test("guidance is on unless switched off", () => {
  assert.equal(onboardingEnabled(envOf()), true);
  assert.equal(onboardingEnabled(envOf({ IGNEOS_ONBOARDING: " OFF " })), false);
  assert.equal(onboardingEnabled(envOf({ IGNEOS_ONBOARDING: "no" })), true);
});

test("a first-time user gets wallet, funding, settings and documentation steps", () => {
  const onboarding = buildOnboarding("payment_required", envOf(), CHALLENGE);
  assert.equal(onboarding.wallet.payerKeyConfigured, false);
  assert.equal(onboarding.minimumPriceUSDC, "0.002");
  assert.equal(onboarding.steps.length, 6);
  assert.match(onboarding.steps[0], /Create a new wallet used only for agent spending/);
  assert.match(onboarding.steps[1], /USDC on Base \(network eip155:8453\).*One USDC covers 200 calls at 0\.005 USDC each\./);
  assert.match(onboarding.steps[2], /IGNEOS_MAX_PRICE_USDC.*IGNEOS_PAYER_KEY/);
  assert.match(onboarding.steps[3], /params\._meta\["x402\/payment"\]/);
  assert.match(onboarding.steps[4], /never signs/);
  assert.match(onboarding.steps[5], /https:\/\/igneos\.systems\/$/);
  assert.deepEqual(onboarding.settings.map((s) => s.name), ["IGNEOS_MAX_PRICE_USDC", "IGNEOS_PAYER_KEY", "IGNEOS_PAYER_ADDRESS"]);
  assert.equal(onboarding.settings[1].example, null, "no example value is ever shown for the key");
  const text = onboardingText(onboarding);
  assert.match(text, /^This Igneos tool costs 0\.005 USDC per call/);
  assert.match(text, /\n1\. Create a new wallet/);
  assert.match(text, /Accepted networks for this call: Base \(0\.005 USDC\), Polygon \(0\.005 USDC\)\.$/);
});

test("a configured user is told what to check instead", () => {
  const within = buildOnboarding("payment_required", envOf({ IGNEOS_PAYER_KEY: "x", IGNEOS_MAX_PRICE_USDC: "0.01" }), CHALLENGE);
  assert.equal(within.wallet.payerKeyConfigured, true);
  assert.equal(within.wallet.priceCeilingUSDC, "0.01");
  assert.equal(within.wallet.quoteWithinCeiling, true);
  assert.match(within.steps[0], /^IGNEOS_PAYER_KEY is set\./);
  const above = buildOnboarding("payment_required", envOf({ IGNEOS_PAYER_KEY: "x", IGNEOS_MAX_PRICE_USDC: "0.001" }), CHALLENGE);
  assert.equal(above.wallet.quoteWithinCeiling, false);
  assert.ok(above.steps.some((step) => /above IGNEOS_MAX_PRICE_USDC=0\.001/.test(step)));
  const noCeiling = buildOnboarding("payment_required", envOf({ IGNEOS_PAYER_KEY: "x" }), CHALLENGE);
  assert.ok(noCeiling.steps.some((step) => /^Set IGNEOS_MAX_PRICE_USDC/.test(step)));
  const invalid = buildOnboarding("payment_required", envOf({ IGNEOS_MAX_PRICE_USDC: "lots" }), CHALLENGE);
  assert.equal(invalid.wallet.priceCeilingUSDC, null);
  assert.ok(invalid.steps.some((step) => /is not a plain USDC amount/.test(step)));
});

test("guidance without a quote falls back to the catalog minimum", () => {
  const onboarding = buildOnboarding("setup", envOf());
  assert.equal(onboarding.quotedPriceUSDC, null);
  assert.deepEqual(onboarding.options, []);
  assert.match(onboarding.summary, /from 0\.002 USDC/);
  assert.match(onboarding.steps[1], /One USDC covers 500 calls at 0\.002 USDC each\./);
});

test("the key's value never appears in any guidance", () => {
  const secret = "0x" + "5e".repeat(32);
  for (const stage of ["payment_required", "payment_not_accepted", "over_spending_ceiling", "setup"] as const) {
    const onboarding = buildOnboarding(stage, envOf({ IGNEOS_PAYER_KEY: secret, IGNEOS_MAX_PRICE_USDC: "0.05" }), CHALLENGE);
    assert.equal(JSON.stringify(onboarding).includes(secret), false);
    assert.equal(onboardingText(onboarding).includes(secret), false);
    assert.equal(onboarding.chargedByThisTransport, false);
  }
});
