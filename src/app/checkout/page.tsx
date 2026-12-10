import { redirect } from "next/navigation";
import { requireBuyer } from "@/lib/auth";
import { loadCart } from "@/lib/cart";
import { db } from "@/lib/db";
import { formatMoney, formatTotals } from "@/lib/money";
import { CheckoutForm } from "@/components/CheckoutForm";

export const metadata = { title: "Checkout" };

export default async function Checkout() {
  const user = await requireBuyer("/checkout");
  const cart = await loadCart(user.id);
  if (cart.items.length === 0 || cart.problems.length > 0) redirect("/cart");
  const [last, me] = await Promise.all([
    db.order.findFirst({ where: { buyerId: user.id, fulfilment: "DELIVERY" }, orderBy: { createdAt: "desc" } }),
    db.user.findUnique({ where: { id: user.id }, select: { phone: true, district: true, province: true } }),
  ]);
  const defaults = {
    deliveryName: last?.deliveryName ?? user.name,
    deliveryPhone: last?.deliveryPhone ?? me?.phone ?? "",
    deliveryAddress: last?.deliveryAddress ?? "",
    deliveryCity: last?.deliveryCity ?? me?.district ?? "",
    province: last?.province ?? me?.province ?? "",
  };
  const groups = cart.groups.map((g) => ({
    key: g.key,
    name: g.seller.businessName || g.seller.name,
    place: [g.seller.district, g.seller.province].filter(Boolean).join(", "),
    delivery: g.seller.offersDelivery,
    collection: g.seller.offersCollection,
    note: g.seller.deliveryNote ?? "",
    subtotal: formatMoney(g.subtotal, g.currency),
  }));
  return (
    <div className="wrap section">
      <div className="page-head"><div><h1>Checkout</h1><p>No payment is taken online. You pay the supplier directly.</p></div></div>
      <div className="two-col">
        <CheckoutForm defaults={defaults} groups={groups} total={formatTotals(cart.totals)} />
        <aside className="card pad sticky">
          <h3>Your order</h3>
          {cart.groups.map((g) => (
            <div key={g.key} className="stack small">
              <strong>{g.seller.businessName || g.seller.name}</strong>
              {g.items.map((it) => <div key={it.productId} className="row between"><span>{it.quantity} {it.product.unit} · {it.product.title}</span><span>{formatMoney(it.lineCents, it.product.currency)}</span></div>)}
              <hr />
            </div>
          ))}
          <div className="sum"><div className="total"><span>Items</span><span>{formatTotals(cart.totals)}</span></div></div>
          <p className="tiny muted">Delivery fees, if any, are quoted by each supplier and only added once you approve them.</p>
        </aside>
      </div>
    </div>
  );
}
