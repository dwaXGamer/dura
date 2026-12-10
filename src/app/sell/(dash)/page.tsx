import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMoney, formatTotals } from "@/lib/money";
import { sweepSoon } from "@/lib/sweep";
import { formatDate } from "@/lib/text";
import { Bars } from "@/components/Bars";
import { StatusBadge } from "@/components/StatusBadge";
import { Icon } from "@/components/Icon";

export const metadata = { title: "My shop" };

export default async function SellHome() {
  const user = await requireShop();
  const since = new Date(Date.now() - 13 * 86400_000);
  since.setHours(0, 0, 0, 0);
  const [live, lowStock, pending, revenue, recent, daily] = await Promise.all([
    db.product.count({ where: { sellerId: user.id, status: "PUBLISHED" } }),
    db.product.findMany({ where: { sellerId: user.id, status: "PUBLISHED", stock: { lte: 5 } }, select: { id: true, title: true, stock: true, unit: true }, take: 5 }),
    db.order.count({ where: { sellerId: user.id, status: { in: ["PENDING", "QUOTED", "CONFIRMED", "PACKED", "SHIPPED"] } } }),
    db.order.groupBy({ by: ["currency"], where: { sellerId: user.id, status: "COMPLETED" }, _sum: { totalCents: true }, _count: true }),
    db.order.findMany({ where: { sellerId: user.id }, orderBy: { createdAt: "desc" }, take: 6, include: { buyer: { select: { name: true } } } }),
    db.order.findMany({ where: { sellerId: user.id, createdAt: { gte: since }, status: { not: "CANCELLED" } }, select: { createdAt: true, totalCents: true, currency: true } }),
  ]);
  sweepSoon();
  // The chart shows one currency: whichever had the most sales in the window (USD when there are none).
  const chartCur = (["USD", "ZWG"] as const).map((c) => ({ c, sum: daily.filter((o) => o.currency === c).reduce((s, o) => s + o.totalCents, 0) })).sort((a, b) => b.sum - a.sum)[0]!.c;
  const sales = revenue.map((r) => ({ currency: r.currency, cents: r._sum.totalCents ?? 0 }));
  const salesCount = revenue.reduce((s, r) => s + r._count, 0);
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(since.getTime() + i * 86400_000);
    const key = d.toDateString();
    return { label: String(d.getDate()), value: daily.filter((o) => o.currency === chartCur && o.createdAt.toDateString() === key).reduce((s, o) => s + o.totalCents, 0) };
  });

  return (
    <>
      <div className="page-head">
        <div><h1>Hello, {user.name.split(" ")[0]}</h1><p>Here is how {user.businessName || "your shop"} is doing.</p></div>
        <a className="btn" href="/sell/products/new"><Icon name="plus" />Add product</a>
      </div>
      <div className="stats">
        <div className="card stat"><span className="ic"><Icon name="money" /></span><span>Completed sales</span><strong>{formatTotals(sales)}</strong><small>{salesCount} orders</small></div>
        <div className="card stat"><span className="ic"><Icon name="box" /></span><span>Open orders</span><strong>{pending}</strong><small><a href="/sell/orders">Manage</a></small></div>
        <div className="card stat"><span className="ic"><Icon name="tag" /></span><span>Live products</span><strong>{live}</strong><small><a href="/sell/products">View all</a></small></div>
        <div className="card stat"><span className="ic"><Icon name="clock" /></span><span>Low stock</span><strong>{lowStock.length}</strong><small>5 or fewer left</small></div>
      </div>
      <div className="card pad">
        <h3>Orders in the last 14 days{chartCur === "ZWG" ? " (ZiG)" : ""}</h3>
        <Bars data={days} format={(c) => formatMoney(c, chartCur)} />
      </div>
      <div className="two-col section">
        <div className="card">
          <div className="panel-head"><h3>Latest orders</h3><a href="/sell/orders" className="small">All orders</a></div>
          {recent.length === 0 ? <p className="pad muted">No orders yet. Share your storefront link with buyers to get started.</p> : (
            <div className="table-wrap"><table className="t"><tbody>
              {recent.map((o) => (
                <tr key={o.id}><td><a href={`/sell/orders/${o.id}`}><strong>{o.number}</strong></a><div className="tiny muted">{o.buyer.name}</div></td><td>{formatMoney(o.totalCents, o.currency)}</td><td><StatusBadge status={o.status} fulfilment={o.fulfilment} /></td><td className="small muted nowrap">{formatDate(o.createdAt)}</td></tr>
              ))}
            </tbody></table></div>
          )}
        </div>
        <div className="card pad">
          <h3>Running low</h3>
          {lowStock.length === 0 ? <p className="small muted">All good. Nothing is running low.</p> : (
            <ul className="small">{lowStock.map((p) => <li key={p.id}><a href={`/sell/products/${p.id}`}>{p.title}</a>: {p.stock} {p.unit}</li>)}</ul>
          )}
        </div>
      </div>
    </>
  );
}
