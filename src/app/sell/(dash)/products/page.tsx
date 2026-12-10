import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { quickStock, setProductStatus } from "@/actions/products";
import { Empty } from "@/components/ProductCard";
import { Icon } from "@/components/Icon";

export const metadata = { title: "My products" };

const TABS = [["all", "All"], ["PUBLISHED", "Live"], ["DRAFT", "Drafts"], ["SUSPENDED", "Suspended"]] as const;

export default async function Products({ searchParams }: { searchParams: Promise<{ tab?: string; saved?: string }> }) {
  const user = await requireShop();
  const sp = await searchParams;
  const tab = TABS.find(([k]) => k === sp.tab)?.[0] ?? "all";
  const products = await db.product.findMany({
    where: { sellerId: user.id, ...(tab !== "all" ? { status: tab } : {}) },
    orderBy: { updatedAt: "desc" },
    include: { category: { select: { name: true } } },
  });
  return (
    <>
      <div className="page-head"><div><h1>Products</h1><p>Everything you sell on Dura.</p></div><a className="btn" href="/sell/products/new"><Icon name="plus" />Add product</a></div>
      {sp.saved === "live" && <p className="notice ok">Saved and live on the market{user.shopStatus === "PENDING" ? " (visible once your shop is approved)" : ""}.</p>}
      {sp.saved === "draft" && <p className="notice info">Saved as a draft. Buyers cannot see it until you publish.</p>}
      <div className="tabsbar">{TABS.map(([k, l]) => <a key={k} href={k === "all" ? "/sell/products" : `/sell/products?tab=${k}`} className={tab === k ? "on" : undefined}>{l}</a>)}</div>
      {products.length === 0 ? (
        <div className="card"><Empty icon="tag" title="No products here yet"><a className="btn" href="/sell/products/new">Add your first product</a></Empty></div>
      ) : (
        <div className="card table-wrap">
          <table className="t">
            <thead><tr><th></th><th>Product</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>{p.images[0] ? <img className="thumb" src={p.images[0]} alt="" width={46} height={40} loading="lazy" /> : <span className="thumb noimg" />}</td>
                  <td><a href={`/sell/products/${p.id}`}><strong>{p.title}</strong></a><div className="tiny muted">{p.category.name}{p.ratingCount ? ` · ${p.ratingAvg.toFixed(1)}★ (${p.ratingCount})` : ""}</div></td>
                  <td className="nowrap">{formatMoney(p.priceCents, p.currency)} <span className="tiny muted">/ {p.unit}</span></td>
                  <td>
                    <form action={quickStock} className="row">
                      <input type="hidden" name="id" value={p.id} />
                      <input className="input qty-in" name="stock" type="number" min={0} defaultValue={p.stock} aria-label={`Stock for ${p.title}`} />
                      <button className="btn ghost sm">Set</button>
                    </form>
                  </td>
                  <td><span className={`badge ${p.status === "PUBLISHED" ? "green" : p.status === "SUSPENDED" ? "red" : ""}`}>{p.status === "PUBLISHED" ? "Live" : p.status === "DRAFT" ? "Draft" : "Suspended"}</span></td>
                  <td>
                    <div className="actions">
                      <a className="btn ghost sm" href={`/p/${p.id}`}><Icon name="eye" />View</a>
                      {p.status !== "SUSPENDED" && (
                        <form action={setProductStatus}>
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="to" value={p.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"} />
                          <button className="btn ghost sm" disabled={p.status !== "PUBLISHED" && p.images.length === 0} title={p.images.length === 0 ? "Add a photo first" : undefined}>{p.status === "PUBLISHED" ? "Unpublish" : "Publish"}</button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
