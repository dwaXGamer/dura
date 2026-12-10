import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/text";

export const metadata = { title: "Activity log" };

export default async function Activity() {
  await requireAdmin();
  const logs = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 300, include: { user: { select: { name: true, email: true } } } });
  return (
    <>
      <div className="page-head"><div><h1>Activity log</h1><p>Sign ins, orders and admin actions. Kept for accountability.</p></div></div>
      <div className="card table-wrap">
        <table className="t">
          <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>IP</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="small nowrap">{formatDateTime(l.createdAt)}</td>
                <td className="small">{l.user ? l.user.name : "-"}</td>
                <td><code className="small">{l.action}</code></td>
                <td className="small muted">{l.target ?? "-"}</td>
                <td className="tiny muted">{l.ip ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
