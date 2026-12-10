import type { Prisma, ProductStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { setProductModeration } from "@/actions/admin";

export const metadata = { title: "Products" };

export default async function AdminProducts({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const where: Prisma.ProductWhereInput = {
    ...(["PUBLISHED", "DRAFT", "SUSPENDED"].includes(sp.status ?? "") ? { status: sp.status as ProductStatus } : {}),
    ...(sp.status === "featured" ? { featured: true } : {}),
    ...(sp.q ? { title: { contains: sp.q.slice(0, 80), mode: "insensitive" } } : {}),
  };
  const products = await db.product.findMany({ where, orderBy: { createdAt: "desc" }, take: 200, include: { seller: { select: { id: true, name: true, businessName: true, status: true } }, category: { select: { name: true } } } });
  const tabs: [string, string][] = [["", "All"], ["PUBLISHED", "Live"], ["featured", "Featured"], ["DRAFT", "Drafts"], ["SUSPENDED", "Suspended"]];
  return (
    <>
      <div className="page-head">
        <div><h1>Products</h1><p>Feature the best listings and hide anything that breaks the rules.</p></div>
        <form className="row" action="/admin/products"><input className="input" name="q" placeholder="Search titles" defaultValue={sp.q} aria-label="Search products" /><button className="btn ghost sm">Search</button></form>
      </div>
      <div className="tabsbar">{tabs.map(([k, l]) => <a key={k} href={`/admin/products${k ? `?status=${k}` : ""}`} className={(sp.status ?? "") === k ? "on" : undefined}>{l}</a>)}</div>
      <div className="card table-wrap">
        <table className="t">
          <thead><tr><th></th><th>Product</th><th>Supplier</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>{p.images[0] ? <img className="thumb" src={p.images[0]} alt="" width={46} height={40} loading="lazy" /> : null}</td>
                <td><a href={`/p/${p.id}`}><strong>{p.title}</strong></a><div className="tiny muted">{p.category.name}</div></td>
                <td className="small"><a href={`/s/${p.seller.id}`}>{p.seller.businessName || p.seller.name}</a>{p.seller.status !== "ACTIVE" && <div className="tiny muted">shop {p.seller.status.toLowerCase()}</div>}</td>
                <td className="nowrap">{formatMoney(p.priceCents, p.currency)} <span className="tiny muted">/ {p.unit}</span></td>
                <td>{p.stock}</td>
                <td><span className={`badge ${p.status === "PUBLISHED" ? "green" : p.status === "SUSPENDED" ? "red" : ""}`}>{p.status.toLowerCase()}</span>{p.featured && <span className="badge gold">featured</span>}</td>
                <td>
                  <div className="actions">
                    {p.status === "PUBLISHED" && (
                      <form action={setProductModeration}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="op" value={p.featured ? "unfeature" : "feature"} /><button className="btn ghost sm">{p.featured ? "Unfeature" : "Feature"}</button></form>
                    )}
                    <form action={setProductModeration}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="op" value={p.status === "SUSPENDED" ? "restore" : "suspend"} /><button className={`btn sm ${p.status === "SUSPENDED" ? "" : "danger"}`}>{p.status === "SUSPENDED" ? "Restore" : "Suspend"}</button></form>
                  </div>
                </td>
              </tr>
            ))}
            {products.length === 0 && <tr><td colSpan={7} className="muted">No products match.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
