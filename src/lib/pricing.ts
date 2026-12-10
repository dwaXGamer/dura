/** Bulk pricing: a lower unit price from a quantity upwards. Pure functions, shared by cart, checkout and forms. */

export type Tier = { minQuantity: number; priceCents: number };

/** Unit price for a quantity: the cheapest tier the quantity reaches, or the base price. */
export function unitPrice(basePriceCents: number, tiers: Tier[], quantity: number): number {
  let price = basePriceCents;
  for (const t of tiers) if (quantity >= t.minQuantity && t.priceCents < price) price = t.priceCents;
  return price;
}

export const MAX_TIERS = 3;

/**
 * Checks seller-entered tiers. Each must start above the minimum order, be cheaper than the base
 * price and cheaper than the tier before it. Returns sorted tiers or a message for the seller.
 */
export function checkTiers(basePriceCents: number, minOrder: number, tiers: Tier[]): { ok: true; tiers: Tier[] } | { ok: false; message: string } {
  const sorted = [...tiers].sort((a, b) => a.minQuantity - b.minQuantity);
  if (sorted.length > MAX_TIERS) return { ok: false, message: `Up to ${MAX_TIERS} bulk prices.` };
  let lastQty = minOrder;
  let lastPrice = basePriceCents;
  for (const t of sorted) {
    if (!Number.isInteger(t.minQuantity) || t.minQuantity <= lastQty) return { ok: false, message: "Each bulk price must start at a bigger quantity than the minimum order and the bulk price before it." };
    if (t.priceCents <= 0 || t.priceCents >= lastPrice) return { ok: false, message: "Each bulk price must be lower than the normal price and the bulk price before it." };
    lastQty = t.minQuantity;
    lastPrice = t.priceCents;
  }
  return { ok: true, tiers: sorted };
}
