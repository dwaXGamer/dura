import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.SITE_URL || "http://localhost:3300").replace(/\/+$/, "");
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/sell/", "/cart", "/checkout", "/orders", "/messages", "/notifications", "/account"] }], sitemap: `${base}/sitemap.xml` };
}
