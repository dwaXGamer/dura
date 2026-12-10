import type { CardProduct } from "@/lib/catalog";
import { formatMoney } from "@/lib/money";
import { Icon, Stars } from "./Icon";

export function ProductCard({ p, priority = false }: { p: CardProduct; priority?: boolean }) {
  const img = p.images[0];
  return (
    <a href={`/p/${p.id}`} className="pcard">
      <div className="ph">
        {img ? <img src={img} alt="" width={400} height={300} loading={priority ? "eager" : "lazy"} decoding="async" /> : <div className="noimg"><Icon name="image" /></div>}
        {p.stock <= 0 ? <span className="badge red">Sold out</span> : p.featured ? <span className="badge gold">Featured</span> : null}
      </div>
      <div className="body">
        <h3>{p.title}</h3>
        <div className="meta"><Icon name="store" /><span>{p.seller.businessName || p.seller.name}</span></div>
        {p.province && <div className="meta"><Icon name="pin" /><span>{[p.district, p.province].filter(Boolean).join(", ")}</span></div>}
        {p.ratingCount > 0 && <div className="meta"><Stars value={p.ratingAvg} /> <span>({p.ratingCount})</span></div>}
        <div className="price">{formatMoney(p.priceCents, p.currency)} <small>/ {p.unit}</small></div>
        {p.tiers[0] && <div className="tiny bulk">From {formatMoney(p.tiers[p.tiers.length - 1]!.priceCents, p.currency)} in bulk</div>}
      </div>
    </a>
  );
}

export function ProductGrid({ items, eager = 0 }: { items: CardProduct[]; eager?: number }) {
  return <div className="products">{items.map((p, i) => <ProductCard key={p.id} p={p} priority={i < eager} />)}</div>;
}

export function Empty({ icon = "leaf", title, children }: { icon?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} />
      <h3>{title}</h3>
      {children}
    </div>
  );
}
