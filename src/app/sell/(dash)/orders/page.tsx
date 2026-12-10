import type { OrderStatus } from "@prisma/client";
import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/text";
import { StatusBadge } from "@/components/StatusBadge";
import { sweepSoon } from "@/lib/sweep";
import { Empty } from "@/components/ProductCard";

export const metadata = { title: "Orders" };

const TABS: [string, string, OrderStatus[] | null][] = [
  ["open", "To do", ["PENDING", "QUOTED", "CONFIRMED", "PACKED"]],
  ["transit", "On the way", ["SHIPPED", "DELIVERED"]],
  ["done", "Completed", ["COMPLETED"]],
  ["cancelled", "Cancelled", ["CANCELLED"]],
  ["all", "All", null],
];

export default async function SellOrders({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireShop();
  sweepSoon();
  const key = (await searchParams).tab ?? "open";
  const tab = TABS.find(([k]) => k === key) ?? TABS[0]!;
  const orders = await db.order.findMany({
    where: { sellerId: user.id, ...(tab[2] ? { status: { in: tab[2] } } : {}) },
    orderBy: { createdAt: "desc" }, take: 200,
    include: { buyer: { select: { name: true } }, items: { select: { title: true, quantity: true, unit: true } } },
  });
  return (
    <>
      <div className="page-head"><div><h1>Orders</h1><p>Accept new orders quickly. Buyers see every update.</p></div></div>
      <div className="tabsbar">{TABS.map(([k, l]) => <a key={k} href={`/sell/orders?tab=${k}`} className={tab[0] === k ? "on" : undefined}>{l}</a>)}</div>
      {orders.length === 0 ? <div className="card"><Empty icon="box" title="Nothing here" /></div> : (
        <div className="card table-wrap">
          <table className="t">
            <thead><tr><th>Order</th><th>Buyer</th><th>Items</th><th>Total</th><th>Status</th><th>Placed</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td><a href={`/sell/orders/${o.id}`}><strong>{o.number}</strong></a></td>
                  <td>{o.buyer.name}<div className="tiny muted">{o.deliveryCity}, {o.province}</div></td>
                  <td className="small">{o.items.map((i) => `${i.quantity} ${i.unit} ${i.title}`).join(", ").slice(0, 80)}</td>
                  <td className="nowrap">{formatMoney(o.totalCents, o.currency)}</td>
                  <td><StatusBadge status={o.status} fulfilment={o.fulfilment} /></td>
                  <td className="small muted nowrap">{formatDateTime(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
