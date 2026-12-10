import type { Prisma } from "@prisma/client";
import { requireBuyer } from "@/lib/auth";
import { db } from "@/lib/db";
import { OPEN_STATUSES, buyerTodo, waitingOnBuyer } from "@/lib/buyer";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/text";
import { StatusBadge } from "@/components/StatusBadge";
import { sweepSoon } from "@/lib/sweep";
import { Empty } from "@/components/ProductCard";

export const metadata = { title: "My orders" };

const TABS = [
  { key: "all", label: "All" },
  { key: "open", label: "Open" },
  { key: "you", label: "Waiting on you" },
  { key: "done", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default async function Orders({ searchParams }: { searchParams: Promise<{ placed?: string; show?: string }> }) {
  const user = await requireBuyer("/orders");
  sweepSoon();
  const sp = await searchParams;
  const placed = sp.placed === "1";
  const show: Tab = TABS.some((t) => t.key === sp.show) ? (sp.show as Tab) : "all";
  const filters: Record<Tab, Prisma.OrderWhereInput> = {
    all: { buyerId: user.id },
    open: { buyerId: user.id, status: { in: [...OPEN_STATUSES] } },
    you: waitingOnBuyer(user.id),
    done: { buyerId: user.id, status: "COMPLETED" },
    cancelled: { buyerId: user.id, status: "CANCELLED" },
  };
  const [orders, counts] = await Promise.all([
    db.order.findMany({
      where: filters[show], orderBy: { createdAt: "desc" }, take: 100,
      include: { seller: { select: { name: true, businessName: true } }, items: { select: { title: true, quantity: true, unit: true } }, dispute: { select: { id: true } } },
    }),
    Promise.all(TABS.map((t) => db.order.count({ where: filters[t.key] }))),
  ]);
  return (
    <div className="me-page">
      <div className="page-head"><div><h1>My orders</h1><p>Track deliveries and confirm when your goods arrive.</p></div><a className="btn ghost" href="/market">Keep shopping</a></div>
      {placed && <p className="notice ok">Your orders were sent to the suppliers. They have 48 hours to accept. If delivery costs extra, you approve the fee first. You get an alert at each step.</p>}
      <nav className="seg" aria-label="Filter orders">
        {TABS.map((t, i) => (
          <a key={t.key} href={t.key === "all" ? "/orders" : `/orders?show=${t.key}`} className={show === t.key ? "on" : undefined} aria-current={show === t.key ? "page" : undefined}>
            {t.label}<span>{counts[i]}</span>
          </a>
        ))}
      </nav>
      {orders.length === 0 ? (
        <div className="card"><Empty icon="box" title={show === "all" ? "No orders yet" : "Nothing here"}>{show === "all" ? <a className="btn" href="/market">Start shopping</a> : <a href="/orders">See all orders</a>}</Empty></div>
      ) : (
        <div className="order-list">
          {orders.map((o) => {
            const todo = buyerTodo(o);
            return (
              <a key={o.id} href={`/orders/${o.id}`} className={todo ? "card order-row hot" : "card order-row"}>
                <div className="or-main">
                  <div className="or-top"><strong>{o.number}</strong><StatusBadge status={o.status} fulfilment={o.fulfilment} /></div>
                  <div className="small">{o.seller.businessName || o.seller.name}</div>
                  <div className="small muted or-items">{o.items.map((i) => `${i.quantity} ${i.unit} ${i.title}`).join(", ")}</div>
                </div>
                <div className="or-side">
                  <b>{formatMoney(o.totalCents, o.currency)}</b>
                  <span className="tiny muted">{formatDate(o.createdAt)}</span>
                  {todo && <span className="or-todo">{todo}</span>}
                </div>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
