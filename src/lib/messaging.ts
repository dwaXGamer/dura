import "server-only";
import type { Channel } from "@prisma/client";
import { db } from "./db";

/**
 * Outgoing SMS, WhatsApp and email. Every message is written to the Outbox table first, then sent.
 * Failed sends stay in the table and are retried by the sweep (src/lib/sweep.ts).
 *
 * Providers, switched on by environment variables:
 *   Email: Resend           RESEND_API_KEY, EMAIL_FROM
 *   SMS or WhatsApp: Twilio TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM, PHONE_CHANNEL=sms|whatsapp
 * Without a provider: in development the message is printed to the server log (so codes can be read there);
 * in production it is marked SKIPPED.
 */

const MAX_ATTEMPTS = 5;
const isProd = () => process.env.NODE_ENV === "production" && process.env.MESSAGES_LOG_ONLY !== "1";

export function phoneChannel(): Channel {
  return process.env.PHONE_CHANNEL === "whatsapp" ? "WHATSAPP" : "SMS";
}

function emailProvider() {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  return key && from ? { key, from } : null;
}

function twilioProvider() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM;
  return sid && token && from ? { sid, token, from } : null;
}

/** Whether messages on this channel actually reach people (or the dev log). */
export function channelReady(channel: Channel): boolean {
  if (!isProd()) return true;
  return channel === "EMAIL" ? emailProvider() !== null : twilioProvider() !== null;
}

export async function queueMessage(m: { userId?: string | null; channel: Channel; to: string; subject?: string; body: string }): Promise<string> {
  const row = await db.outbox.create({
    data: { userId: m.userId ?? null, channel: m.channel, to: m.to.slice(0, 200), subject: m.subject?.slice(0, 200), body: m.body.slice(0, 2000) },
    select: { id: true },
  });
  return row.id;
}

async function send(channel: Channel, to: string, subject: string | null, body: string): Promise<"sent" | "skipped"> {
  if (channel === "EMAIL") {
    const p = emailProvider();
    if (p) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${p.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: p.from, to: [to], subject: subject ?? "Dura", text: body }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return "sent";
    }
  } else {
    const p = twilioProvider();
    if (p) {
      const wa = channel === "WHATSAPP";
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(p.sid)}/Messages.json`, {
        method: "POST",
        headers: { Authorization: `Basic ${Buffer.from(`${p.sid}:${p.token}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ To: wa ? `whatsapp:${to}` : to, From: wa && !p.from.startsWith("whatsapp:") ? `whatsapp:${p.from}` : p.from, Body: body }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Twilio ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return "sent";
    }
  }
  if (isProd()) return "skipped";
  console.log(`\n[messages] ${channel} to ${to}${subject ? ` | ${subject}` : ""}\n${body}\n`);
  return "sent";
}

/** Sends the given queued messages, or every retryable one when no ids are given. */
export async function flushOutbox(ids?: string[]): Promise<void> {
  const rows = await db.outbox.findMany({
    where: ids ? { id: { in: ids }, status: "QUEUED" } : { status: { in: ["QUEUED", "FAILED"] }, attempts: { lt: MAX_ATTEMPTS }, createdAt: { gt: new Date(Date.now() - 2 * 86400_000) } },
    orderBy: { createdAt: "asc" },
    take: 50,
  });
  for (const r of rows) {
    try {
      const out = await send(r.channel, r.to, r.subject, r.body);
      await db.outbox.update({ where: { id: r.id }, data: out === "sent" ? { status: "SENT", sentAt: new Date(), attempts: { increment: 1 }, error: null } : { status: "SKIPPED", error: "No provider configured" } });
    } catch (e) {
      await db.outbox.update({ where: { id: r.id }, data: { status: "FAILED", attempts: { increment: 1 }, error: (e instanceof Error ? e.message : String(e)).slice(0, 500) } });
    }
  }
}
