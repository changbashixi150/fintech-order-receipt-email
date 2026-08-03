type EmailReply = {
  ok: boolean;
  data?: { message_id: string };
  error?: { code?: string; hint?: string; message?: string };
  metadata?: Record<string, unknown>;
};

export {};

const apiKey = process.env.INFRAI_API_KEY;

if (!apiKey) {
  throw new Error("Set INFRAI_API_KEY before sending a receipt.");
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>\"]/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
  })[character] as string);
}

function retryDelay(response: Response, attempt: number): number {
  const retryAfter = response.headers.get("Retry-After");
  const seconds = retryAfter ? Number(retryAfter) : NaN;
  return Number.isFinite(seconds) ? seconds * 1000 : 500 * 2 ** attempt;
}

async function sendEmail(payload: { to: string; subject: string; html: string }): Promise<{ message_id: string }> {
  const idempotencyKey = crypto.randomUUID();

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch("https://api.infrai.cc/v1/email/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(payload),
    });

    if (response.status === 429 && attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, retryDelay(response, attempt)));
      continue;
    }

    const reply = await response.json() as EmailReply;
    if (!reply.ok || !reply.data?.message_id) {
      throw new Error(reply.error?.hint ?? reply.error?.message ?? reply.error?.code ?? "Email request failed.");
    }
    return reply.data;
  }

  throw new Error("Email request could not be completed.");
}

const infrai = {
  email: {
    send: sendEmail,
  },
};

const to = process.env.RECEIPT_TO;
const orderId = process.env.ORDER_ID ?? "ORDER-1042";
const amountCents = Number(process.env.AMOUNT_CENTS ?? "2499");

if (!to || !Number.isSafeInteger(amountCents) || amountCents < 0) {
  throw new Error("Set RECEIPT_TO and a non-negative integer AMOUNT_CENTS.");
}

const amount = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
}).format(amountCents / 100);

const receipt = await infrai.email.send({
  to,
  subject: `Receipt for order ${orderId}`,
  html: `<h1>Payment received</h1><p>Order: <strong>${escapeHtml(orderId)}</strong></p><p>Total: <strong>${amount}</strong></p><p>Thank you for your order.</p>`,
});

console.log(`Receipt sent. Message ID: ${receipt.message_id}`);
