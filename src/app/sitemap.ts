import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { LIVE } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.SITE_URL || "http://localhost:3300").replace(/\/+$/, "");
  const products = await db.product.findMany({ where: LIVE, select: { id: true, updatedAt: true }, take: 5000 });
  return [
    { url: `${base}/` }, { url: `${base}/market` }, { url: `${base}/sell/join` }, { url: `${base}/how-it-works` },
    ...products.map((p) => ({ url: `${base}/p/${p.id}`, lastModified: p.updatedAt })),
  ];
}
