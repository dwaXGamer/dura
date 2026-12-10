import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { LIVE, cardSelect } from "@/lib/catalog";
import { formatMoney } from "@/lib/money";
import { formatDate, initials } from "@/lib/text";
import { Gallery } from "@/components/Gallery";
import { AddToCart } from "@/components/AddToCart";
import { ProductGrid } from "@/components/ProductCard";
import { Icon, Stars } from "@/components/Icon";

async function load(id: string) {
  return db.product.findUnique({
    where: { id: id.slice(0, 40) },
    include: {
      category: true, subcategory: true,
      seller: { select: { id: true, name: true, businessName: true, province: true, district: true, avatarUrl: true, status: true, shopStatus: true, createdAt: true, offersDelivery: true, offersCollection: true, deliveryNote: true } },
      tiers: { orderBy: { minQuantity: "asc" } },
      reviews: { where: { hidden: false }, orderBy: { createdAt: "desc" }, take: 30, include: { user: { select: { name: true } } } },
    },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await load((await params).id);
  if (!p || p.status !== "PUBLISHED") return { title: "Product", robots: { index: false } };
  return { title: p.title, description: p.description.slice(0, 160), openGraph: { images: p.images[0] ? [p.images[0]] : undefined } };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [p, user] = await Promise.all([load(id), currentUser()]);
  if (!p) notFound();
  const live = p.status === "PUBLISHED" && p.seller.status === "ACTIVE" && p.seller.shopStatus === "ACTIVE";
  const isOwner = user?.id === p.sellerId;
  if (!live && !isOwner && user?.role !== "ADMIN") notFound();

  const more = await db.product.findMany({ where: { ...LIVE, sellerId: p.sellerId, NOT: { id: p.id } }, select: cardSelect, take: 4, orderBy: { createdAt: "desc" } });
  const sellerName = p.seller.businessName || p.seller.name;
  const sales = await db.order.count({ where: { sellerId: p.sellerId, status: "COMPLETED" } });

  return (
    <div className="wrap">
      <nav className="crumbs" aria-label="Breadcrumb">
        <a href="/market">Market</a><span>/</span>
        <a href={`/market?cat=${p.category.slug}`}>{p.category.name}</a>
        {p.subcategory && <><span>/</span><a href={`/market?cat=${p.subcategory.slug}`}>{p.subcategory.name}</a></>}
      </nav>
      {!live && <p className="notice warn">Only you{user?.role === "ADMIN" ? " (admin)" : ""} can see this page. {p.status !== "PUBLISHED" ? `The product is ${p.status.toLowerCase()}.` : "The shop is not approved yet."}</p>}
      <div className="pdp">
        <Gallery images={p.images} title={p.title} />
        <div className="buybox">
          <h1>{p.title}</h1>
          {p.ratingCount > 0 && <p className="row small"><Stars value={p.ratingAvg} /> <a href="#reviews">{p.ratingAvg.toFixed(1)} from {p.ratingCount} {p.ratingCount === 1 ? "review" : "reviews"}</a></p>}
          <div className="price">{formatMoney(p.priceCents, p.currency)} <small>per {p.unit}</small></div>
          {p.tiers.length > 0 && (
            <table className="tiers">
              <caption className="small muted">Buy more, pay less</caption>
              <tbody>
                <tr><td>{p.minQuantity} to {p.tiers[0]!.minQuantity - 1} {p.unit}</td><td>{formatMoney(p.priceCents, p.currency)} each</td></tr>
                {p.tiers.map((t, i) => <tr key={t.id}><td>{t.minQuantity}{p.tiers[i + 1] ? ` to ${p.tiers[i + 1]!.minQuantity - 1}` : "+"} {p.unit}</td><td><strong>{formatMoney(t.priceCents, p.currency)}</strong> each</td></tr>)}
              </tbody>
            </table>
          )}
          <div className="facts">
            <div className="fact"><span>In stock</span><strong>{p.stock > 0 ? `${p.stock} ${p.unit}` : "Sold out"}</strong></div>
            <div className="fact"><span>Minimum order</span><strong>{p.minQuantity} {p.unit}</strong></div>
            {p.province && <div className="fact"><span>Location</span><strong>{[p.district, p.province].filter(Boolean).join(", ")}</strong></div>}
            {p.harvestDate && <div className="fact"><span>Harvested</span><strong>{formatDate(p.harvestDate)}</strong></div>}
            <div className="fact"><span>Getting it</span><strong>{[p.seller.offersDelivery && "Delivery", p.seller.offersCollection && "Collection"].filter(Boolean).join(" or ")}</strong></div>
          </div>
          {isOwner ? (
            <a className="btn ghost lg block" href={`/sell/products/${p.id}`}><Icon name="edit" />Edit this product</a>
          ) : user?.role === "ADMIN" ? (
            <p className="notice info small">Admin accounts cannot order.</p>
          ) : p.stock >= p.minQuantity && live ? (
            <AddToCart productId={p.id} min={p.minQuantity} max={p.stock} unit={p.unit} signedIn={!!user} price={p.priceCents} currency={p.currency} tiers={p.tiers.map((t) => ({ minQuantity: t.minQuantity, priceCents: t.priceCents }))} />
          ) : (
            <p className="notice warn">This product is sold out right now. Message the supplier to ask when more is coming.</p>
          )}
          <div className="card pad-sm seller-card">
            {p.seller.avatarUrl ? <img className="avatar lg" src={p.seller.avatarUrl} alt="" width={64} height={64} /> : <span className="avatar lg">{initials(sellerName)}</span>}
            <div className="grow">
              <strong><a href={`/s/${p.seller.id}`}>{sellerName}</a></strong>
              <div className="small muted">{[p.seller.district, p.seller.province].filter(Boolean).join(", ")}</div>
              <div className="tiny muted">On Dura since {formatDate(p.seller.createdAt)}{sales > 0 ? ` · ${sales} completed ${sales === 1 ? "order" : "orders"}` : ""}</div>
            </div>
            {!isOwner && <a className="btn ghost sm" href={user ? `/messages/${p.seller.id}?about=${p.id}` : `/login?next=/p/${p.id}`}><Icon name="chat" />Message</a>}
          </div>
        </div>
      </div>

      <div className="two-col section">
        <div className="stack">
          <div className="card pad">
            <h2>About this product</h2>
            <p className="desc">{p.description}</p>
          </div>
          <div className="card pad" id="reviews">
            <h2>Reviews</h2>
            {p.reviews.length === 0 ? <p className="muted">No reviews yet. Buyers can review after an order is completed.</p> : p.reviews.map((r) => (
              <div key={r.id} className="review">
                <div className="row between"><strong>{r.user.name.split(" ")[0]}</strong><span className="tiny muted">{formatDate(r.createdAt)}</span></div>
                <Stars value={r.rating} />
                {r.comment && <p className="no-m">{r.comment}</p>}
                {r.reply && <div className="reply"><strong className="small">Reply from {sellerName}</strong><br />{r.reply}</div>}
              </div>
            ))}
          </div>
        </div>
        <div className="card pad">
          <h3><Icon name="shield" className="ic-sm" /> Buying safely</h3>
          <ul className="small muted">
            {p.seller.deliveryNote && <li>Supplier's delivery note: "{p.seller.deliveryNote}"</li>}
            <li>If delivery costs extra, the supplier quotes it and you approve it before the order is confirmed.</li>
            <li>Check goods before paying where you can. For EcoCash or bank, only pay the details shown on your order page.</li>
            <li>Only confirm "received" once you have your order. If something is wrong, report it on the order page.</li>
          </ul>
        </div>
      </div>

      {more.length > 0 && (
        <section className="section">
          <div className="sec-head"><h2>More from {sellerName}</h2><a href={`/s/${p.seller.id}`}>Visit shop</a></div>
          <ProductGrid items={more} />
        </section>
      )}
    </div>
  );
}
