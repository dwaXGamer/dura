import type { OrderStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/text";
import { STATUS_LABEL } from "@/lib/orderflow";
import { StatusBadge } from "@/components/StatusBadge";

export const metadata = { title: "Orders" };

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = sp.status && sp.status in STATUS_LABEL ? (sp.status as OrderStatus) : undefined;
  const orders = await db.order.findMany({
    where: { ...(status ? { status } : {}), ...(sp.q ? { number: { contains: sp.q.slice(0, 20).toUpperCase() } } : {}) },
    orderBy: { createdAt: "desc" }, take: 200,
    include: { buyer: { select: { name: true } }, seller: { select: { name: true, businessName: true } } },
  });
  return (
    <>
      <div className="page-head">
        <div><h1>Orders</h1><p>Every order on the marketplace.</p></div>
        <form className="row" action="/admin/orders"><input className="input" name="q" placeholder="Order number" defaultValue={sp.q} aria-label="Search orders" /><button className="btn ghost sm">Find</button></form>
      </div>
      <div className="tabsbar">
        <a href="/admin/orders" className={!status ? "on" : undefined}>All</a>
        {(Object.keys(STATUS_LABEL) as OrderStatus[]).map((s) => <a key={s} href={`/admin/orders?status=${s}`} className={status === s ? "on" : undefined}>{STATUS_LABEL[s]}</a>)}
      </div>
      <div className="card table-wrap">
        <table className="t">
          <thead><tr><th>Order</th><th>Buyer</th><th>Supplier</th><th>Total</th><th>Status</th><th>Placed</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td><a href={`/admin/orders/${o.id}`}><strong>{o.number}</strong></a></td>
                <td className="small">{o.buyer.name}</td>
                <td className="small">{o.seller.businessName || o.seller.name}</td>
                <td className="nowrap">{formatMoney(o.totalCents, o.currency)}</td>
                <td><StatusBadge status={o.status} fulfilment={o.fulfilment} /></td>
                <td className="small muted nowrap">{formatDateTime(o.createdAt)}</td>
              </tr>
            ))}
            {orders.length === 0 && <tr><td colSpan={6} className="muted">No orders.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
