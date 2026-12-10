import "server-only";
import type { Currency } from "@prisma/client";
import { db } from "./db";
import { unitPrice } from "./pricing";
import { sumByCurrency } from "./money";

const sellerSelect = { id: true, name: true, businessName: true, status: true, shopStatus: true, offersDelivery: true, offersCollection: true, deliveryNote: true, district: true, province: true } as const;

/**
 * The cart, split into one group per supplier and currency (each group becomes one order).
 * Unit prices include bulk pricing for the chosen quantity.
 */
export async function loadCart(userId: string) {
  const rows = await db.cartItem.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: { product: { include: { seller: { select: sellerSelect }, tiers: { orderBy: { minQuantity: "asc" } } } } },
  });
  const items = rows.map((it) => {
    const price = unitPrice(it.product.priceCents, it.product.tiers, it.quantity);
    return { ...it, unitPriceCents: price, lineCents: price * it.quantity, bulk: price < it.product.priceCents };
  });
  type Item = (typeof items)[number];
  const groups = new Map<string, { key: string; seller: Item["product"]["seller"]; currency: Currency; items: Item[]; subtotal: number }>();
  for (const it of items) {
    const key = `${it.product.sellerId}:${it.product.currency}`;
    const g = groups.get(key) ?? { key, seller: it.product.seller, currency: it.product.currency, items: [], subtotal: 0 };
    g.items.push(it);
    g.subtotal += it.lineCents;
    groups.set(key, g);
  }
  const problems = items
    .map((it) => {
      const p = it.product;
      if (p.sellerId === userId) return { id: p.id, msg: `${p.title} is your own product. Remove it to continue.` };
      if (p.status !== "PUBLISHED" || p.seller.status !== "ACTIVE" || p.seller.shopStatus !== "ACTIVE") return { id: p.id, msg: `${p.title} is no longer available. Remove it to continue.` };
      if (p.stock < it.quantity) return { id: p.id, msg: p.stock > 0 ? `Only ${p.stock} ${p.unit} of ${p.title} left. Lower the quantity.` : `${p.title} sold out. Remove it to continue.` };
      if (it.quantity < p.minQuantity) return { id: p.id, msg: `${p.title} has a minimum order of ${p.minQuantity} ${p.unit}.` };
      return null;
    })
    .filter((x): x is { id: string; msg: string } => x !== null);
  const list = [...groups.values()];
  const totals = sumByCurrency(list.map((g) => ({ currency: g.currency, cents: g.subtotal })));
  return { items, groups: list, totals, problems };
}
export type Cart = Awaited<ReturnType<typeof loadCart>>;
