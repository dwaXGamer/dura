import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { LIVE, cardSelect } from "@/lib/catalog";
import { formatDate, initials } from "@/lib/text";
import { Empty, ProductGrid } from "@/components/ProductCard";
import { Icon, Stars } from "@/components/Icon";

async function load(id: string) {
  return db.user.findFirst({ where: { id: id.slice(0, 40), shopStatus: { not: "NONE" } }, select: { shopStatus: true, offersDelivery: true, offersCollection: true, deliveryNote: true, id: true, name: true, businessName: true, bio: true, province: true, district: true, avatarUrl: true, status: true, createdAt: true } });
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const s = await load((await params).id);
  return { title: s?.businessName || s?.name || "Shop", description: s?.bio?.slice(0, 160) };
}

export default async function Store({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [s, me] = await Promise.all([load(id), currentUser()]);
  if (!s || ((s.status !== "ACTIVE" || s.shopStatus !== "ACTIVE") && me?.id !== s.id && me?.role !== "ADMIN")) notFound();
  const [products, rating, sales] = await Promise.all([
    db.product.findMany({ where: { ...LIVE, sellerId: s.id }, select: cardSelect, orderBy: [{ featured: "desc" }, { createdAt: "desc" }], take: 120 }),
    db.review.aggregate({ where: { product: { sellerId: s.id }, hidden: false }, _avg: { rating: true }, _count: true }),
    db.order.count({ where: { sellerId: s.id, status: "COMPLETED" } }),
  ]);
  const name = s.businessName || s.name;
  return (
    <div className="wrap section">
      {s.status !== "ACTIVE" && <p className="notice warn">This shop is not public yet. It goes live once approved.</p>}
      <div className="card pad store-head">
        {s.avatarUrl ? <img className="avatar xl" src={s.avatarUrl} alt="" width={96} height={96} /> : <span className="avatar xl">{initials(name)}</span>}
        <div className="grow">
          <h1 className="no-m">{name}</h1>
          <p className="small muted no-m"><Icon name="pin" className="ic-sm" /> {[s.district, s.province].filter(Boolean).join(", ") || "Zimbabwe"} · On Dura since {formatDate(s.createdAt)}</p>
          <p className="small muted no-m"><Icon name="truck" className="ic-sm" /> {[s.offersDelivery && "Delivers", s.offersCollection && "Collection from the farm"].filter(Boolean).join(" · ")}{s.deliveryNote ? `. ${s.deliveryNote}` : ""}</p>
          <p className="small no-m">{rating._count > 0 ? <><Stars value={rating._avg.rating ?? 0} /> {(rating._avg.rating ?? 0).toFixed(1)} from {rating._count} reviews · </> : null}{sales} completed {sales === 1 ? "order" : "orders"}</p>
        </div>
        {me?.id !== s.id && <a className="btn ghost" href={me ? `/messages/${s.id}` : `/login?next=/s/${s.id}`}><Icon name="chat" />Message</a>}
      </div>
      {s.bio && <div className="card pad section-xs"><p className="desc no-m">{s.bio}</p></div>}
      <div className="section">
        <h2>Products ({products.length})</h2>
        {products.length ? <ProductGrid items={products} /> : <Empty icon="tag" title="No products listed right now" />}
      </div>
    </div>
  );
}
