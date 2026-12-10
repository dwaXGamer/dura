import type { Metadata } from "next";
import { categoryTree, searchProducts, SORTS, type MarketQuery } from "@/lib/catalog";
import { PROVINCES } from "@/lib/zw";
import { Empty, ProductGrid } from "@/components/ProductCard";
import { Pager } from "@/components/Pager";
import { Icon } from "@/components/Icon";

export async function generateMetadata({ searchParams }: { searchParams: Promise<MarketQuery> }): Promise<Metadata> {
  const q = (await searchParams).q;
  return { title: q ? `"${q.slice(0, 60)}" on the market` : "Market" };
}

export default async function Market({ searchParams }: { searchParams: Promise<MarketQuery> }) {
  const sp = await searchParams;
  const [cats, res] = await Promise.all([categoryTree(), searchProducts(sp)]);
  const link = (patch: Partial<MarketQuery>) => {
    const u = new URLSearchParams();
    const merged = { ...sp, page: undefined, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) u.set(k, String(v));
    const s = u.toString();
    return `/market${s ? `?${s}` : ""}`;
  };
  const active = cats.flatMap((c) => [c, ...c.children]).find((c) => c.slug === sp.cat);
  const heading = sp.q ? `Results for "${sp.q}"` : active ? active.name : "All products";

  const filters = (
    <>
      <h3>Category</h3>
      <ul>
        <li><a href={link({ cat: undefined })} className={!sp.cat ? "on" : undefined}>All categories</a></li>
        {cats.map((c) => (
          <li key={c.id}>
            <a href={link({ cat: c.slug })} className={sp.cat === c.slug ? "on" : undefined}>{c.name}</a>
            {(sp.cat === c.slug || c.children.some((s) => s.slug === sp.cat)) && c.children.length > 0 && (
              <ul>{c.children.map((s) => <li key={s.id}><a href={link({ cat: s.slug })} className={sp.cat === s.slug ? "on" : undefined}>{s.name}</a></li>)}</ul>
            )}
          </li>
        ))}
      </ul>
      <h3>Province</h3>
      <ul>
        <li><a href={link({ province: undefined })} className={!sp.province ? "on" : undefined}>Anywhere</a></li>
        {PROVINCES.map((p) => <li key={p}><a href={link({ province: p })} className={sp.province === p ? "on" : undefined}>{p}</a></li>)}
      </ul>
      <h3>Availability</h3>
      <ul>
        <li><a href={link({ instock: sp.instock === "1" ? undefined : "1" })} className={sp.instock === "1" ? "on" : undefined}>In stock only</a></li>
      </ul>
    </>
  );

  return (
    <div className="wrap market">
      <aside className="filters" aria-label="Filters">
        <details className="filter-toggle card pad-sm">
          <summary className="row"><Icon name="filter" className="ic-sm" /> <strong>Filters</strong></summary>
          <div className="stack">{filters}</div>
        </details>
        <div className="hide-md">{filters}</div>
      </aside>
      <section>
        <div className="toolbar">
          <div>
            <h1 className="no-m">{heading}</h1>
            <span className="small muted">{res.total} {res.total === 1 ? "product" : "products"}{sp.province ? ` in ${sp.province}` : ""}</span>
          </div>
          <form action="/market" className="row">
            {Object.entries(sp).filter(([k, v]) => v && k !== "sort" && k !== "page").map(([k, v]) => <input key={k} type="hidden" name={k} value={String(v)} />)}
            <label htmlFor="sort" className="small muted">Sort</label>
            <select id="sort" name="sort" defaultValue={res.sort}>
              {Object.entries(SORTS).filter(([k]) => k !== "best" || sp.q).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </select>
            <button className="btn ghost sm">Apply</button>
          </form>
        </div>
        {res.items.length > 0 ? <ProductGrid items={res.items} eager={4} /> : (
          <Empty icon="search" title="Nothing found">
            <p>Try a different word, or look in all categories.</p>
            <a className="btn ghost" href="/market">Clear filters</a>
          </Empty>
        )}
        <Pager page={res.page} pages={res.pages} href={(p) => link({ page: String(p) })} />
      </section>
    </div>
  );
}
