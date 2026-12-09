# Make your first paid Igneos call

Start with a predictable SHA-256 checksum for the public text `hello`. You can check the exact price without a wallet or a payment. The example was verified to return an x402 V2 quote of **0.002 USDC on Base** on 2026-12-05. The live quote is authoritative.

## 1. Check the quote without spending

```sh
curl --silent --show-error --include \
  'https://igneos.systems/api/v1/crypto/hash-hmac.php?input=hello&algorithms=sha256,keccak256'
```

Expect **HTTP 402** and a `PAYMENT-REQUIRED` header. This is the normal quote, not a failed purchase. Decode the header locally as Base64 JSON, or open it in an x402-capable client. Check x402 version 2, the Igneos resource, the recipient, the asset and the selected network. For Base (`eip155:8453`), an amount of `2000` for native USDC is 0.002 USDC. If anything differs from what you intended to authorize, stop before signing.

For Node.js 22 or newer, the public connector also offers an explicit quote-only command. It never reads a payer key or signs, even if a funded wallet is configured:

```sh
npx -y github:requiredtruth/igneos.systems --quote crypto_hash_hmac '{"input":"hello","algorithms":"sha256,keccak256"}'
```

A successful quote reports `ok: true`, `paid: false` and the live payment terms. The command exits nonzero if it fails to find a V2 challenge with a nonempty list of payment options. This is not approval to pay: check the product URL, price, network, token and recipient before using `--buy`.

## 2. Authorize one call, then check the result

Use a funded wallet on the offered network and a payment-capable client you trust. If you're setting up a client, use the [x402 buyer quickstart](https://docs.cdp.coinbase.com/x402/buyer/quickstart). Set a spend limit before using the client. Use the identical GET URL with the client. In x402 V2, the client retries that GET with `PAYMENT-SIGNATURE`. Never paste a wallet key or signed payment into an issue, chat or support message.

On success, expect **HTTP 200**, a `PAYMENT-RESPONSE` settlement header, and this value at `digests.sha256`:

```text
0x2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824
```

If the signed call times out, check the original settlement before authorizing another payment. If you need help, email [principal@igneos.systems](mailto:principal@igneos.systems) with the route, time and HTTP status; leave out wallet keys and payment signatures.

## If a payment is refused for insufficient funds

If the response explicitly says `insufficient_funds` and you have no settlement receipt, get a fresh unsigned quote. Check the **paying wallet’s** balance for the exact USDC asset on the network you chose from that quote. A USDC balance on another network, or in a different wallet, does not cover this call. Once the paying wallet has enough, confirm the previous attempt did not settle before authorizing one new call. If its status is uncertain, check it with support before retrying.

If you use the Node.js connector, run `npx -y github:requiredtruth/igneos.systems --check-wallet` to check the configured address, network and USDC balance without buying anything. Compare its network to the quote. If `balanceVerified` is false, the command did not verify the balance; check it in your wallet before retrying.

For a no-argument example, try [U.S. Public Debt Change](skills/igneos-finance-us-public-debt-change/SKILL.md). This quote-only command does not sign or spend:

```sh
npx -y github:requiredtruth/igneos.systems --quote finance_us_public_debt_change '{}'
```

The unsigned endpoint returned **0.005 USDC** on Base, Polygon and Solana when checked on 2026-12-05. Use the current quote to confirm the price, network and asset before paying.

## Compensation Budget: check your inputs before paying

This [Compensation Budget example](skills/igneos-jobs-compensation-budget/SKILL.md) estimates employer cost for 25 per hour, 40 hours per week, 52 paid weeks and a 20% employer burden. Check the quote without a wallet or payment:

```sh
curl --silent --show-error --include \
  'https://igneos.systems/api/v1/jobs/compensation-budget.php?hourlyRate=25&weeklyHours=40&paidWeeks=52&employerBurdenPct=20'
```

The example returned HTTP 402 with an x402 V2 quote of **0.002 USDC** on Base, Polygon and Solana when checked on 2026-12-06. Confirm the current terms before signing.

If you get **HTTP 400 `invalid_input`**, check the `fields` array to see what to fix. Send all four inputs as plain numeric strings, without commas, currency symbols or percent signs. Use `20` for a 20% employer burden, not `20%` or `0.20`. After correcting the inputs, request a fresh **unsigned** quote for the corrected request. If a previous signed attempt may have settled, reconcile its receipt before authorizing another payment.

## Check a holiday calendar and convert an invoice amount

If you bill across borders, check the holiday calendar before picking a due date, then convert a sample invoice amount at the published reference rate. You can request both quotes directly without listing every MCP tool, connecting a wallet, or spending:

```sh
curl --silent --show-error --include \
  'https://igneos.systems/api/v1/calendar/public-holidays.php?country=US&year=2026'

curl --silent --show-error --include \
  'https://igneos.systems/api/v1/finance/currency-convert.php?from=USD&to=EUR&amount=100'
```

Both unsigned GETs returned HTTP 402 with x402 V2 offers of **0.002 USDC per call** on Base and Polygon on 2026-12-09. Use the current quote for each call and authorize only the result you need. Currency Convert uses dated reference rates, not executable exchange quotes.

See [Public Holidays](skills/igneos-calendar-public-holidays/SKILL.md) and [Currency Convert](skills/igneos-finance-currency-convert/SKILL.md) for inputs and output details.

## Use the Igneos Node.js connector

Before creating or funding a wallet, run `npx -y github:requiredtruth/igneos.systems --doctor` to check connectivity, tool count and price range. To see individual tools and prices, use `npx -y github:requiredtruth/igneos.systems --list-tools --refresh`. Neither command makes a purchase.

The [connector setup](shims/npm/README.md#how-paying-works) also supports the same checksum example. It can create a dedicated payer on your machine with `igneos_wallet_create` and show its public address, balance and limits with `igneos_wallet`. Before enabling payments, set a per-call ceiling and a session budget; use only a dedicated wallet, not your regular wallet. The connector can sign on your machine when configured; the transport-only clients do not.

The connector has been exercised against the live gateway through signature validation, but a funded settlement through it has not yet been independently verified. See its [current verification status](shims/npm/README.md#verification-status).

## Use another MCP client

Connect to `https://igneos.systems/mcp.php`. Listing tools is free. Call `crypto_hash_hmac` with `{"input":"hello","algorithms":"sha256,keccak256"}` to get the quote.

To pay from your own machine without writing any signing code, use the Node.js transport in this repository (Node.js 22 or newer, no dependencies):

```sh
npx -y github:requiredtruth/igneos.systems --wallet-new     # dedicated payer wallet; prints its address
# send a little native USDC on Base to that address, then:
npx -y github:requiredtruth/igneos.systems --buy crypto_hash_hmac '{"input":"hello","algorithms":"sha256,keccak256"}'
```

It signs one authorization for the quoted 0.002 USDC, sends the call once and prints the receipt and the digest above. The same program is the MCP server you add to Claude Desktop, Claude Code, Cursor and other clients; it pays inside a per-call ceiling and a session budget. See [how paying works](shims/npm/README.md#how-paying-works), the [client setup guide](shims/CLIENTS.md) and the [product schema](https://igneos.systems/openapi.json). The Python, Deno, Go and Rust transports forward a payment your own client signs.
