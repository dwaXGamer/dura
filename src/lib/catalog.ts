import "server-only";
import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { PAGE_SIZE } from "./site";
import { matchProducts } from "./search";

/** Only these products are visible to the public. */
export const LIVE: Prisma.ProductWhereInput = { status: "PUBLISHED", seller: { status: "ACTIVE", shopStatus: "ACTIVE" } };

export const cardSelect = {
  id: true, title: true, priceCents: true, currency: true, unit: true, images: true, stock: true, featured: true,
  province: true, district: true, ratingAvg: true, ratingCount: true,
  seller: { select: { businessName: true, name: true } },
  tiers: { select: { minQuantity: true, priceCents: true }, orderBy: { minQuantity: "asc" } },
} satisfies Prisma.ProductSelect;

export type CardProduct = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export const categoryTree = cache(async () => {
  const all = await db.category.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  const top = all.filter((c) => c.parentId === null);
  return top.map((t) => ({ ...t, children: all.filter((c) => c.parentId === t.id) }));
});

export const SORTS = {
  best: { label: "Best match", order: [{ createdAt: "desc" }] },
  new: { label: "Newest", order: [{ createdAt: "desc" }] },
  cheap: { label: "Price: low to high", order: [{ priceCents: "asc" }] },
  dear: { label: "Price: high to low", order: [{ priceCents: "desc" }] },
  rated: { label: "Best rated", order: [{ ratingAvg: "desc" }, { ratingCount: "desc" }] },
} satisfies Record<string, { label: string; order: Prisma.ProductOrderByWithRelationInput[] }>;
export type SortKey = keyof typeof SORTS;

export type MarketQuery = { q?: string; cat?: string; province?: string; sort?: string; page?: string; seller?: string; instock?: string };

export async function searchProducts(p: MarketQuery) {
  const where: Prisma.ProductWhereInput[] = [LIVE];
  const q = (p.q || "").trim().slice(0, 80);
  const ranks = q ? await matchProducts(q) : null;
  if (ranks) where.push({ id: { in: [...ranks.keys()] } });
  if (p.cat) {
    const cat = await db.category.findUnique({ where: { slug: p.cat.slice(0, 80) }, select: { id: true, parentId: true } });
    if (cat) where.push(cat.parentId ? { subcategoryId: cat.id } : { categoryId: cat.id });
  }
  if (p.province) where.push({ province: p.province.slice(0, 60) });
  if (p.seller) where.push({ sellerId: p.seller.slice(0, 40) });
  if (p.instock === "1") where.push({ stock: { gt: 0 } });

  const sort: SortKey = p.sort && p.sort in SORTS && (p.sort !== "best" || ranks) ? (p.sort as SortKey) : ranks ? "best" : "new";
  const page = Math.max(1, Math.min(500, Number.parseInt(p.page || "1", 10) || 1));
  const filter = { AND: where };

  if (ranks && sort === "best") {
    // Relevance order lives in the ranks map, so page through ids in that order.
    const ids = (await db.product.findMany({ where: filter, select: { id: true, featured: true } }))
      .sort((a, b) => (ranks.get(b.id) ?? 0) - (ranks.get(a.id) ?? 0) || Number(b.featured) - Number(a.featured));
    const pageIds = ids.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((x) => x.id);
    const cards = await db.product.findMany({ where: { id: { in: pageIds } }, select: cardSelect });
    const byId = new Map(cards.map((c) => [c.id, c]));
    const items = pageIds.map((id) => byId.get(id)).filter((c): c is CardProduct => c !== undefined);
    return { total: ids.length, items, page, pages: Math.max(1, Math.ceil(ids.length / PAGE_SIZE)), sort };
  }

  const [total, items] = await Promise.all([
    db.product.count({ where: filter }),
    db.product.findMany({
      where: filter, select: cardSelect,
      orderBy: [{ featured: "desc" }, ...SORTS[sort].order, { id: "asc" }],
      take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE,
    }),
  ]);
  return { total, items, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), sort };
}
