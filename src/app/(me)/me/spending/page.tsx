import type { Currency } from "@prisma/client";
import { requireBuyer } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMoney, formatTotals } from "@/lib/money";
import { Bars } from "@/components/Bars";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Spending" };

const MONTHS = 6;

export default async function Spending() {
  const user = await requireBuyer("/me/spending");
  const since = new Date();
  since.setDate(1); since.setHours(0, 0, 0, 0);
  since.setMonth(since.getMonth() - (MONTHS - 1));

  const [orders, items] = await Promise.all([
    db.order.findMany({ where: { buyerId: user.id }, select: { status: true, totalCents: true, currency: true, createdAt: true, sellerId: true, seller: { select: { businessName: true, name: true } } } }),
    db.orderItem.findMany({ where: { order: { buyerId: user.id, status: { not: "CANCELLED" } } }, select: { totalCents: true, order: { select: { currency: true } }, product: { select: { category: { select: { name: true, slug: true } } } } } }),
  ]);

  const kept = orders.filter((o) => o.status !== "CANCELLED");
  const done = orders.filter((o) => o.status === "COMPLETED");
  const cancelled = orders.length - kept.length;
  const totals = (rows: { currency: Currency; totalCents: number }[]) => {
    const m = new Map<Currency, number>();
    for (const r of rows) m.set(r.currency, (m.get(r.currency) ?? 0) + r.totalCents);
    return [...m.entries()].map(([currency, cents]) => ({ currency, cents }));
  };
  const spent = totals(done);
  // Charts and averages use the currency the buyer spends most in.
  const main: Currency = totals(kept).sort((a, b) => b.cents - a.cents)[0]?.currency ?? "USD";
  const mainKept = kept.filter((o) => o.currency === main);
  const avg = mainKept.length ? Math.round(mainKept.reduce((s, o) => s + o.totalCents, 0) / mainKept.length) : 0;
  const finished = done.length + cancelled;

  const months = Array.from({ length: MONTHS }, (_, i) => {
    const d = new Date(since); d.setMonth(since.getMonth() + i);
    const value = mainKept.filter((o) => o.createdAt.getFullYear() === d.getFullYear() && o.createdAt.getMonth() === d.getMonth()).reduce((s, o) => s + o.totalCents, 0);
    return { label: d.toLocaleString("en-ZW", { month: "short" }), value };
  });

  const byCat = new Map<string, { name: string; slug: string; cents: number; n: number }>();
  for (const it of items) {
    if (it.order.currency !== main) continue;
    const c = it.product.category;
    const row = byCat.get(c.slug) ?? { name: c.name, slug: c.slug, cents: 0, n: 0 };
    row.cents += it.totalCents; row.n += 1;
    byCat.set(c.slug, row);
  }
  const cats = [...byCat.values()].sort((a, b) => b.cents - a.cents).slice(0, 5);
  const catMax = Math.max(1, ...cats.map((c) => c.cents));

  const bySeller = new Map<string, { id: string; name: string; cents: number; n: number }>();
  for (const o of mainKept) {
    const row = bySeller.get(o.sellerId) ?? { id: o.sellerId, name: o.seller.businessName || o.seller.name, cents: 0, n: 0 };
    row.cents += o.totalCents; row.n += 1;
    bySeller.set(o.sellerId, row);
  }
  const sellers = [...bySeller.values()].sort((a, b) => b.cents - a.cents).slice(0, 5);

  return (
    <>
      <div className="page-head"><div><h1>Spending</h1><p>Where your money goes on Dura. Cancelled orders are left out.</p></div></div>
      {orders.length === 0 ? (
        <div className="card pad"><p className="muted">Your spending shows here after your first order.</p><a className="btn" href="/market">Start shopping</a></div>
      ) : (
        <>
          <div className="stats">
            <div className="card stat"><span className="ic"><Icon name="money" /></span><span>Spent</span><strong className="stat-money">{formatTotals(spent)}</strong><small>Completed orders</small></div>
            <div className="card stat"><span className="ic"><Icon name="box" /></span><span>Orders</span><strong>{orders.length}</strong><small>{done.length} completed, {cancelled} cancelled</small></div>
            <div className="card stat"><span className="ic"><Icon name="tag" /></span><span>Average order</span><strong className="stat-money">{formatMoney(avg, main)}</strong><small>Orders in {main === "ZWG" ? "ZiG" : "US dollars"}</small></div>
            <div className="card stat"><span className="ic"><Icon name="check" /></span><span>Went through</span><strong>{finished ? `${Math.round((done.length / finished) * 100)}%` : "None yet"}</strong><small>Of finished orders</small></div>
          </div>
          <div className="card pad">
            <h3>Ordered each month{main === "ZWG" ? " (ZiG)" : ""}</h3>
            <Bars data={months} format={(c) => formatMoney(c, main)} />
          </div>
          <div className="me-two section">
            <div className="card pad">
              <h3>Top categories</h3>
              {cats.length === 0 ? <p className="small muted">Nothing yet.</p> : (
                <ul className="rank">
                  {cats.map((c) => (
                    <li key={c.slug}>
                      <div className="rank-row"><a href={`/market?cat=${c.slug}`}>{c.name}</a><b>{formatMoney(c.cents, main)}</b></div>
                      <meter min={0} max={catMax} value={c.cents} aria-label={`${c.name} share`} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="card pad">
              <h3>Sellers you buy from most</h3>
              {sellers.length === 0 ? <p className="small muted">Nothing yet.</p> : (
                <ul className="rank">
                  {sellers.map((s) => (
                    <li key={s.id} className="rank-row">
                      <a href={`/s/${s.id}`}>{s.name}</a>
                      <span className="small muted">{s.n} {s.n === 1 ? "order" : "orders"} · <b>{formatMoney(s.cents, main)}</b></span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
