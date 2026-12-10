import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime, initials } from "@/lib/text";
import { ChatShell } from "@/components/ChatShell";
import { ChatForm, ChatLive } from "@/components/Chat";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Messages" };

export default async function Thread({ params, searchParams }: { params: Promise<{ userId: string }>; searchParams: Promise<{ about?: string; order?: string }> }) {
  const { userId } = await params;
  const sp = await searchParams;
  const me = await requireUser(`/messages/${userId}`);
  if (userId === me.id) notFound();
  const other = await db.user.findUnique({ where: { id: userId.slice(0, 40) }, select: { id: true, name: true, businessName: true, avatarUrl: true, role: true, shopStatus: true } });
  if (!other) notFound();

  await db.message.updateMany({ where: { fromId: other.id, toId: me.id, readAt: null }, data: { readAt: new Date() } });
  const msgs = await db.message.findMany({
    where: { OR: [{ fromId: me.id, toId: other.id }, { fromId: other.id, toId: me.id }] },
    orderBy: { createdAt: "desc" }, take: 200,
    include: { order: { select: { number: true } } },
  });
  msgs.reverse();
  const about = sp.about ? await db.product.findFirst({ where: { id: sp.about.slice(0, 40), sellerId: other.id }, select: { title: true } }) : null;
  const order = sp.order ? await db.order.findFirst({ where: { id: sp.order.slice(0, 40), OR: [{ buyerId: me.id }, { sellerId: me.id }] }, select: { id: true, number: true } }) : null;
  const name = other.businessName || other.name;
  const draft = msgs.length === 0 && about ? `Hi, is "${about.title}" still available?` : undefined;

  return (
    <div className="wrap section">
      <ChatShell userId={me.id} active={other.id}>
        <div className="chat-head">
          <a href="/messages" className="hide-lg" aria-label="All conversations"><Icon name="back" className="ic-sm" /></a>
          {other.avatarUrl ? <img className="avatar" src={other.avatarUrl} alt="" width={32} height={32} /> : <span className="avatar">{initials(name)}</span>}
          <div><strong>{name}</strong><div className="tiny muted">{other.shopStatus === "ACTIVE" ? <a href={`/s/${other.id}`}>View shop</a> : other.role === "ADMIN" ? "Dura team" : "Member"}</div></div>
          {order && <span className="badge blue">About order {order.number}</span>}
        </div>
        <div className="chat-body" id="chat-body">
          {msgs.length === 0 && <p className="center small muted">Say hello. Agree on price, delivery and payment here so there is a record.</p>}
          {msgs.map((m) => (
            <div key={m.id} className={`bubble${m.fromId === me.id ? " me" : ""}`}>
              {m.order && <span className="tiny">Order {m.order.number}<br /></span>}
              {m.body}
              <time dateTime={m.createdAt.toISOString()}>{formatDateTime(m.createdAt)}{m.fromId === me.id && m.readAt ? " · seen" : ""}</time>
            </div>
          ))}
        </div>
        <ChatForm toId={other.id} orderId={order?.id} draft={draft} />
        <ChatLive count={msgs.length} />
      </ChatShell>
    </div>
  );
}
