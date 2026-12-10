import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatMoney, formatTotals } from "@/lib/money";
import { sweepSoon } from "@/lib/sweep";
import { formatDate } from "@/lib/text";
import { Bars } from "@/components/Bars";
import { StatusBadge } from "@/components/StatusBadge";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Admin" };

export default async function AdminHome() {
  await requireAdmin();
  const since = new Date(Date.now() - 29 * 86400_000);
  since.setHours(0, 0, 0, 0);
  const [buyers, suppliers, pending, live, gmv, open, recent, daily, waiting, disputes] = await Promise.all([
    db.user.count({ where: { role: "MEMBER" } }),
    db.user.count({ where: { shopStatus: "ACTIVE" } }),
    db.user.count({ where: { shopStatus: "PENDING" } }),
    db.product.count({ where: { status: "PUBLISHED" } }),
    db.order.groupBy({ by: ["currency"], where: { status: "COMPLETED" }, _sum: { totalCents: true }, _count: true }),
    db.order.count({ where: { status: { in: ["PENDING", "QUOTED", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"] } } }),
    db.order.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { buyer: { select: { name: true } }, seller: { select: { businessName: true, name: true } } } }),
    db.order.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    db.user.findMany({ where: { shopStatus: "PENDING" }, orderBy: { createdAt: "asc" }, take: 5, select: { id: true, name: true, businessName: true, province: true, createdAt: true } }),
    db.dispute.count({ where: { status: "OPEN" } }),
  ]);
  sweepSoon();
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(since.getTime() + i * 86400_000);
    return { label: String(d.getDate()), value: daily.filter((o) => o.createdAt.toDateString() === d.toDateString()).length };
  });
  return (
    <>
      <div className="page-head"><div><h1>Overview</h1><p>The whole marketplace at a glance.</p></div></div>
      <div className="stats">
        <div className="card stat"><span className="ic"><Icon name="money" /></span><span>Completed sales</span><strong>{formatTotals(gmv.map((g) => ({ currency: g.currency, cents: g._sum.totalCents ?? 0 })))}</strong><small>{gmv.reduce((s, g) => s + g._count, 0)} orders{disputes > 0 ? <> · <a href="/admin/disputes">{disputes} open {disputes === 1 ? "dispute" : "disputes"}</a></> : null}</small></div>
        <div className="card stat"><span className="ic"><Icon name="box" /></span><span>Open orders</span><strong>{open}</strong></div>
        <div className="card stat"><span className="ic"><Icon name="users" /></span><span>Members</span><strong>{buyers}</strong><small>{suppliers} with an approved shop</small></div>
        <div className="card stat"><span className="ic"><Icon name="tag" /></span><span>Live products</span><strong>{live}</strong></div>
      </div>
      {pending > 0 && (
        <div className="card section-xs">
          <div className="panel-head"><h3>Shops waiting for approval ({pending})</h3><a className="small" href="/admin/users?shop=PENDING">Review all</a></div>
          <div className="table-wrap"><table className="t"><tbody>
            {waiting.map((u) => <tr key={u.id}><td><strong>{u.businessName}</strong><div className="tiny muted">{u.name}</div></td><td>{u.province}</td><td className="small muted">{formatDate(u.createdAt)}</td><td><a className="btn sm" href={`/admin/users?shop=PENDING#u-${u.id}`}>Review</a></td></tr>)}
          </tbody></table></div>
        </div>
      )}
      <div className="card pad section-xs"><h3>Orders per day, last 30 days</h3><Bars data={days} format={(n) => `${n} orders`} /></div>
      <div className="card section-xs">
        <div className="panel-head"><h3>Latest orders</h3><a className="small" href="/admin/orders">All orders</a></div>
        <div className="table-wrap"><table className="t"><tbody>
          {recent.map((o) => <tr key={o.id}><td><a href={`/admin/orders/${o.id}`}><strong>{o.number}</strong></a></td><td className="small">{o.buyer.name} → {o.seller.businessName || o.seller.name}</td><td>{formatMoney(o.totalCents, o.currency)}</td><td><StatusBadge status={o.status} fulfilment={o.fulfilment} /></td><td className="small muted">{formatDate(o.createdAt)}</td></tr>)}
          {recent.length === 0 && <tr><td className="muted">No orders yet.</td></tr>}
        </tbody></table></div>
      </div>
    </>
  );
}
