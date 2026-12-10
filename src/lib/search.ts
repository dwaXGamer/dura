import "server-only";
import { db } from "./db";
import { toTsQuery } from "./tsquery";

/**
 * Ranked full-text match over product name and description (English stemming, so "tomatoes" finds "tomato"),
 * plus category names and the shop name. Uses the GIN index from migration 20261116091000_product_search.
 * Returns product ids with a relevance score; other filters are applied by the caller.
 */
export async function matchProducts(q: string): Promise<Map<string, number>> {
  const tsq = toTsQuery(q);
  if (!tsq) return new Map();
  const rows = await db.$queryRaw<{ id: string; rank: number }[]>`
    SELECT p."id",
      ts_rank(to_tsvector('english', p."title" || ' ' || p."description"), query)
      + CASE WHEN to_tsvector('english', p."title") @@ query THEN 1 ELSE 0 END AS rank
    FROM "Product" p, to_tsquery('english', ${tsq}) query, to_tsquery('simple', ${tsq}) squery
    WHERE p."status" = 'PUBLISHED' AND (
      to_tsvector('english', p."title" || ' ' || p."description") @@ query
      OR EXISTS (SELECT 1 FROM "Category" c WHERE c."id" IN (p."categoryId", p."subcategoryId") AND to_tsvector('english', c."name") @@ query)
      OR EXISTS (SELECT 1 FROM "User" u WHERE u."id" = p."sellerId" AND to_tsvector('simple', coalesce(u."businessName", '') || ' ' || u."name") @@ squery)
    )
    ORDER BY rank DESC
    LIMIT 2000`;
  return new Map(rows.map((r) => [r.id, Number(r.rank)]));
}
