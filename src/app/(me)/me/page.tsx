import { requireBuyer } from "@/lib/auth";
import { db } from "@/lib/db";
import { LIVE, cardSelect } from "@/lib/catalog";
import { OPEN_STATUSES, buyerTodo, reviewsToWrite, waitingOnBuyer } from "@/lib/buyer";
import { formatMoney, formatTotals } from "@/lib/money";
import { sweepSoon } from "@/lib/sweep";
import { formatDate, timeAgo } from "@/lib/text";
import { Icon } from "@/components/Icon";
import { ProductGrid } from "@/components/ProductCard";
import { StatusBadge } from "@/components/StatusBadge";

export const metadata = { title: "My Dura" };

export default async function MeHome() {
  const user = await requireBuyer("/me");
  sweepSoon();
  const me = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { province: true } });
  const [waiting, open, spent, toReview, recent, cart, bought] = await Promise.all([
    db.order.findMany({
      where: waitingOnBuyer(user.id), orderBy: { statusAt: "asc" }, take: 6,
      select: { id: true, number: true, status: true, statusAt: true, paymentMethod: true, paymentStatus: true, paymentRef: true, fulfilment: true, totalCents: true, currency: true, dispute: { select: { id: true } }, seller: { select: { businessName: true, name: true } } },
    }),
    db.order.count({ where: { buyerId: user.id, status: { in: [...OPEN_STATUSES] } } }),
    db.order.groupBy({ by: ["currency"], where: { buyerId: user.id, status: "COMPLETED" }, _sum: { totalCents: true }, _count: true }),
    reviewsToWrite(user.id),
    db.order.findMany({ where: { buyerId: user.id }, orderBy: { createdAt: "desc" }, take: 5, include: { seller: { select: { businessName: true, name: true } } } }),
    db.cartItem.findMany({ where: { userId: user.id }, select: { quantity: true, product: { select: { priceCents: true, currency: true } } } }),
    db.orderItem.findMany({ where: { order: { buyerId: user.id, status: { not: "CANCELLED" } } }, select: { productId: true }, distinct: ["productId"], take: 40 }),
  ]);
  const boughtIds = bought.map((b) => b.productId);
  const [again, near] = await Promise.all([
    boughtIds.length ? db.product.findMany({ where: { ...LIVE, id: { in: boughtIds }, stock: { gt: 0 } }, select: cardSelect, orderBy: { updatedAt: "desc" }, take: 4 }) : Promise.resolve([]),
    me.province ? db.product.findMany({ where: { ...LIVE, province: me.province, stock: { gt: 0 }, sellerId: { not: user.id } }, select: cardSelect, orderBy: { createdAt: "desc" }, take: 4 }) : Promise.resolve([]),
  ]);
  const spentRows = spent.map((s) => ({ currency: s.currency, cents: s._sum.totalCents ?? 0 }));
  const completed = spent.reduce((n, s) => n + s._count, 0);
  const cartCount = cart.reduce((n, c) => n + c.quantity, 0);
  const cartTotals = formatTotals(Object.values(cart.reduce<Record<string, { currency: "USD" | "ZWG"; cents: number }>>((m, c) => {
    const k = c.product.currency;
    m[k] = { currency: k, cents: (m[k]?.cents ?? 0) + c.quantity * c.product.priceCents };
    return m;
  }, {})));

  return (
    <>
      <div className="page-head">
        <div><h1>Hello, {user.name.split(" ")[0]}</h1><p>Here is what is happening with your orders.</p></div>
        <a className="btn clay" href="/market"><Icon name="store" />Browse the market</a>
      </div>

      <div className="stats">
        <a className="card stat" href="/orders?show=open"><span className="ic"><Icon name="box" /></span><span>Open orders</span><strong>{open}</strong><small>In progress now</small></a>
        <a className={waiting.length ? "card stat hot" : "card stat"} href="/orders?show=you"><span className="ic"><Icon name="bell" /></span><span>Waiting on you</span><strong>{waiting.length}</strong><small>{waiting.length ? "See below" : "Nothing to do"}</small></a>
        <a className="card stat" href="/me/spending"><span className="ic"><Icon name="money" /></span><span>Spent</span><strong className="stat-money">{formatTotals(spentRows)}</strong><small>{completed} completed {completed === 1 ? "order" : "orders"}</small></a>
        <a className="card stat" href="/me/reviews"><span className="ic"><Icon name="star" /></span><span>Reviews to write</span><strong>{toReview.length}</strong><small>Help other buyers</small></a>
      </div>

      {waiting.length > 0 && (
        <div className="card todo">
          <div className="panel-head"><h3>Needs you</h3><a className="small" href="/orders?show=you">See all</a></div>
          <ul>
            {waiting.map((o) => (
              <li key={o.id}>
                <span className="todo-ic"><Icon name={o.status === "QUOTED" ? "truck" : o.status === "CONFIRMED" || o.status === "PACKED" ? "money" : "check"} /></span>
                <div>
                  <b>{buyerTodo(o)}</b>
                  <span className="small muted">{o.number} from {o.seller.businessName || o.seller.name} · {formatMoney(o.totalCents, o.currency)} · {timeAgo(o.statusAt)}</span>
                </div>
                <a className="btn sm" href={`/orders/${o.id}`}>Open</a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="two-col me-grid">
        <div className="card">
          <div className="panel-head"><h3>Recent orders</h3><a href="/orders" className="small">All orders</a></div>
          {recent.length === 0 ? (
            <div className="pad"><p className="muted">You have not ordered anything yet.</p><a className="btn" href="/market">Start shopping</a></div>
          ) : (
            <div className="table-wrap"><table className="t"><tbody>
              {recent.map((o) => (
                <tr key={o.id}>
                  <td><a href={`/orders/${o.id}`}><strong>{o.number}</strong></a><div className="tiny muted">{o.seller.businessName || o.seller.name}</div></td>
                  <td className="nowrap">{formatMoney(o.totalCents, o.currency)}</td>
                  <td><StatusBadge status={o.status} fulfilment={o.fulfilment} /></td>
                  <td className="small muted nowrap">{formatDate(o.createdAt)}</td>
                </tr>
              ))}
            </tbody></table></div>
          )}
        </div>
        <div className="stack">
          <a className="card pad cart-peek" href="/cart">
            <span className="ic"><Icon name="cart" /></span>
            <div><b>Your cart</b><span className="small muted">{cartCount === 0 ? "Empty for now" : `${cartCount} ${cartCount === 1 ? "item" : "items"} · ${cartTotals}`}</span></div>
            <Icon name="arrow" />
          </a>
          {toReview.length > 0 && (
            <a className="card pad cart-peek" href="/me/reviews">
              <span className="ic"><Icon name="star" /></span>
              <div><b>How was {toReview[0]!.title}?</b><span className="small muted">{toReview.length === 1 ? "1 product" : `${toReview.length} products`} waiting for your review</span></div>
              <Icon name="arrow" />
            </a>
          )}
          <a className="card pad cart-peek" href="/me/shops">
            <span className="ic"><Icon name="pin" /></span>
            <div><b>Shops near you</b><span className="small muted">{me.province ? `Sellers in ${me.province}` : "Set your province in Account to see local sellers"}</span></div>
            <Icon name="arrow" />
          </a>
        </div>
      </div>

      {again.length > 0 && (
        <section className="me-section">
          <div className="panel-title"><h2>Buy again</h2><a className="small" href="/orders">From your past orders</a></div>
          <ProductGrid items={again} />
        </section>
      )}
      {near.length > 0 && (
        <section className="me-section">
          <div className="panel-title"><h2>New in {me.province}</h2><a className="small" href={`/market?province=${encodeURIComponent(me.province!)}`}>See all</a></div>
          <ProductGrid items={near} />
        </section>
      )}
    </>
  );
}
