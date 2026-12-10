import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { timeAgo } from "@/lib/text";
import { markAllRead } from "@/actions/account";
import { Empty } from "@/components/ProductCard";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Notifications" };

export default async function Notifications() {
  const user = await requireUser("/notifications");
  const notes = await db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const unread = notes.some((n) => !n.readAt);
  return (
    <div className="me-page">
      <div className="page-head">
        <div><h1>Notifications</h1></div>
        {unread && <form action={markAllRead}><button className="btn ghost sm"><Icon name="check" />Mark all as read</button></form>}
      </div>
      {notes.length === 0 ? <div className="card"><Empty icon="bell" title="You are all caught up" /></div> : (
        <ul className="card notes">
          {notes.map((n) => (
            <li key={n.id} className={n.readAt ? undefined : "unread"}>
              <div className="grow">
                <strong>{n.href ? <a href={n.href}>{n.title}</a> : n.title}</strong>
                <div className="small muted">{n.body}</div>
              </div>
              <span className="tiny muted nowrap">{timeAgo(n.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
