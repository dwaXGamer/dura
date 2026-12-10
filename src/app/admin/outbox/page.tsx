import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { channelReady } from "@/lib/messaging";
import { formatDateTime } from "@/lib/text";

export const metadata = { title: "Sent messages" };

const TONE: Record<string, string> = { SENT: "green", QUEUED: "gold", FAILED: "red", SKIPPED: "" };

export default async function Outbox() {
  await requireAdmin();
  const rows = await db.outbox.findMany({ orderBy: { createdAt: "desc" }, take: 150, include: { user: { select: { name: true } } } });
  const phoneOk = channelReady("SMS");
  const emailOk = channelReady("EMAIL");
  return (
    <>
      <div className="page-head"><div><h1>Sent messages</h1><p>SMS, WhatsApp and email alerts. Failed ones are retried automatically.</p></div></div>
      {(!phoneOk || !emailOk) && (
        <p className="notice warn small">
          {!phoneOk && "SMS and WhatsApp are not set up (TWILIO_* settings). "}
          {!emailOk && "Email is not set up (RESEND_API_KEY and EMAIL_FROM). "}
          Messages for those channels are marked skipped and only appear in the app.
        </p>
      )}
      <div className="card table-wrap">
        <table className="t">
          <thead><tr><th>When</th><th>To</th><th>Channel</th><th>Message</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="small muted nowrap">{formatDateTime(r.createdAt)}</td>
                <td className="small">{r.user?.name ?? "-"}<div className="tiny muted">{r.to}</div></td>
                <td className="small">{r.channel.toLowerCase()}</td>
                {/* Codes are never shown here: anyone with admin access could otherwise take over accounts */}
                <td className="small">{r.subject && <strong>{r.subject}<br /></strong>}{r.body.replace(/\b\d{6}\b/g, "••••••").slice(0, 160)}</td>
                <td><span className={`badge ${TONE[r.status]}`}>{r.status.toLowerCase()}</span>{r.error && <div className="tiny muted">{r.error.slice(0, 80)}</div>}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="muted">Nothing sent yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
