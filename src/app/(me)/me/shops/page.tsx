import { requireBuyer } from "@/lib/auth";
import { db } from "@/lib/db";
import { PROVINCES, isProvince } from "@/lib/zw";
import { initials } from "@/lib/text";
import { Icon, Stars } from "@/components/Icon";

export const metadata = { title: "Shops near you" };

export default async function Shops({ searchParams }: { searchParams: Promise<{ province?: string; district?: string }> }) {
  const user = await requireBuyer("/me/shops");
  const sp = await searchParams;
  const me = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { province: true, district: true } });
  // Default to the buyer's own province. "all" shows every province.
  const province = sp.province === "all" ? null : isProvince(sp.province) ? sp.province : me.province && isProvince(me.province) ? me.province : null;
  const district = province && sp.district ? sp.district.slice(0, 80) : "";

  const where = { shopStatus: "ACTIVE" as const, status: "ACTIVE" as const, id: { not: user.id }, ...(province ? { province } : {}), ...(district ? { district } : {}) };
  const [shops, districts] = await Promise.all([
    db.user.findMany({
      where, orderBy: [{ district: "asc" }, { businessName: "asc" }], take: 120,
      select: { id: true, name: true, businessName: true, bio: true, province: true, district: true, avatarUrl: true, offersDelivery: true, offersCollection: true, deliveryNote: true, _count: { select: { products: { where: { status: "PUBLISHED" } } } } },
    }),
    province ? db.user.findMany({ where: { shopStatus: "ACTIVE", status: "ACTIVE", province, district: { not: null } }, select: { district: true }, distinct: ["district"], orderBy: { district: "asc" } }) : Promise.resolve([]),
  ]);
  const ratings = shops.length ? await db.product.groupBy({ by: ["sellerId"], where: { sellerId: { in: shops.map((s) => s.id) }, ratingCount: { gt: 0 } }, _avg: { ratingAvg: true }, _sum: { ratingCount: true } }) : [];
  const rating = new Map(ratings.map((r) => [r.sellerId, { avg: r._avg.ratingAvg ?? 0, n: r._sum.ratingCount ?? 0 }]));
  // Shops in the buyer's own district come first.
  const sorted = [...shops].sort((a, b) => Number(b.district === me.district) - Number(a.district === me.district));

  return (
    <>
      <div className="page-head"><div><h1>Shops near you</h1><p>Farmers and suppliers by province and district. Buying close by usually means cheaper delivery or an easy collection.</p></div></div>
      <form className="card pad filter-row" action="/me/shops">
        <label className="field">Province
          <select name="province" defaultValue={province ?? "all"}>
            <option value="all">All of Zimbabwe</option>
            {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        {province && districts.length > 0 && (
          <label className="field">District
            <select name="district" defaultValue={district}>
              <option value="">All districts</option>
              {districts.map((d) => <option key={d.district!} value={d.district!}>{d.district}</option>)}
            </select>
          </label>
        )}
        <button className="btn" type="submit"><Icon name="filter" />Show shops</button>
      </form>
      {!me.province && <p className="notice info">Add your province in <a href="/account">Account</a> and this page will open on shops near you.</p>}

      {sorted.length === 0 ? (
        <div className="card pad"><p className="muted no-m">No shops {district ? `in ${district}` : province ? `in ${province}` : ""} yet. <a href="/me/shops?province=all">See every province</a>.</p></div>
      ) : (
        <div className="shop-grid">
          {sorted.map((s) => {
            const r = rating.get(s.id);
            return (
              <div key={s.id} className="card shop-card">
                <div className="shop-top">
                  {s.avatarUrl ? <img className="avatar lg" src={s.avatarUrl} alt="" width={64} height={64} /> : <span className="avatar lg">{initials(s.businessName || s.name)}</span>}
                  <div>
                    <a href={`/s/${s.id}`}><b>{s.businessName || s.name}</b></a>
                    <span className="small muted"><Icon name="pin" className="ic-sm" /> {[s.district, s.province].filter(Boolean).join(", ") || "Zimbabwe"}{s.district && s.district === me.district ? " · your district" : ""}</span>
                    {r && r.n > 0 && <span className="small"><Stars value={r.avg} /> <span className="muted">({r.n})</span></span>}
                  </div>
                </div>
                {s.bio && <p className="small shop-bio">{s.bio}</p>}
                <div className="row shop-tags">
                  <span className="badge">{s._count.products} {s._count.products === 1 ? "product" : "products"}</span>
                  {s.offersDelivery && <span className="badge green"><Icon name="truck" className="ic-sm" />Delivers</span>}
                  {s.offersCollection && <span className="badge blue">Collection</span>}
                </div>
                {s.deliveryNote && <p className="tiny muted">{s.deliveryNote}</p>}
                <div className="row shop-actions">
                  <a className="btn sm" href={`/s/${s.id}`}>Visit shop</a>
                  <a className="btn ghost sm" href={`/messages/${s.id}`}><Icon name="chat" />Message</a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
