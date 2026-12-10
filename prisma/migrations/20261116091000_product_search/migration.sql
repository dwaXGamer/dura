-- Full-text search over product names and descriptions (English stemming, so "tomatoes" finds "tomato").
-- Managed here in SQL because Prisma cannot describe expression indexes. src/lib/search.ts must use the same expression.
CREATE INDEX "Product_search_idx" ON "Product" USING GIN (to_tsvector('english', "title" || ' ' || "description"));
