# Send a fintech order receipt with TypeScript

This small backend script sends the receipt that follows a settled order: recipient, order number, and the charged amount are assembled in one place before delivery. It uses Infrai through one plain REST call, so the application needs a single `INFRAI_API_KEY` and no mail SDK.

The request body contains only the recipient, subject, and HTML receipt. The API response is checked before its `message_id` is printed, which gives the order workflow a delivery reference to retain alongside its own records. Retries keep the same idempotency key for the full send attempt.

## Run it

Use a recent Node.js release with built-in TypeScript stripping, then provide an API key and a destination address:

```bash
export INFRAI_API_KEY="your-key"
export RECEIPT_TO="customer@example.com"
npm run send
```

Optional order values make the example match a local payment event:

```bash
ORDER_ID="ORDER-2048" AMOUNT_CENTS=6499 npm run send
```

The successful command prints a receipt message ID. The source is deliberately a single file: copy its `infrai.email.send` call into the point where your payment provider marks an order paid, and replace the environment values with your order data.

## Files

`src/send-receipt.ts` contains the receipt markup, envelope handling, retry policy, and request. `package.json` provides the command without adding a runtime dependency.

## License

MIT

## Production notes

The example above is intentionally minimal. A few things to wire up for real use:

**Account & key**

Sign in once at the [Infrai console](https://infrai.cc) for a key; the same key and wallet span every capability, from any language over HTTP. Top-ups, autorecharge and usage live in the docs: https://docs.infrai.cc.

**Email deliverability (required for real sending)**
- By default mail goes through a **shared** verified sender — fine for tests, but generic From + limited volume + shared reputation.
- For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- Use a dedicated subdomain and **warm it up** (ramp volume over days) to protect deliverability.
