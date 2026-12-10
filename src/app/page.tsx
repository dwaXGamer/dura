import { db } from "@/lib/db";
import { LIVE, cardSelect, categoryTree } from "@/lib/catalog";
import { PROVINCES } from "@/lib/zw";
import { formatMoney } from "@/lib/money";
import { ProductGrid } from "@/components/ProductCard";
import { Icon, catIcon } from "@/components/Icon";
import { SectionHead } from "@/components/SectionHead";

/** Category photos in /public/brand. They come from the original E-Farm product photos. */
const CAT_PHOTOS = new Set(["fresh-produce", "grains-cereals", "livestock", "dairy", "inputs", "machinery"]);

const BUY = [
  { icon: "tag", title: "Bulk prices", text: "Sellers can set lower prices when you buy more." },
  { icon: "truck", title: "Delivery or collection", text: "Any delivery fee is quoted, and you approve it first." },
  { icon: "money", title: "Pay the seller directly", text: "Cash, EcoCash or bank transfer, no middleman." },
  { icon: "shield", title: "Help when something goes wrong", text: "Report a problem and our team decides fairly." },
];

const SELL = [
  { icon: "store", title: "A free shop", text: "No listing fees. Your shop goes live once our team checks it." },
  { icon: "money", title: "Your price, your currency", text: "Sell in US dollars or ZiG, with bulk prices if you like." },
  { icon: "bell", title: "Orders come to you", text: "Get an alert for every order and reply from your phone." },
  { icon: "star", title: "A name buyers trust", text: "Reviews come only from buyers who completed an order." },
];

export default async function Home() {
  const [cats, featured, latest, live, counts, pick] = await Promise.all([
    categoryTree(),
    db.product.findMany({ where: { ...LIVE, featured: true, stock: { gt: 0 } }, select: cardSelect, orderBy: { updatedAt: "desc" }, take: 4 }),
    db.product.findMany({ where: LIVE, select: cardSelect, orderBy: { createdAt: "desc" }, take: 8 }),
    db.product.count({ where: LIVE }),
    db.product.groupBy({ by: ["categoryId"], where: LIVE, _count: { _all: true } }),
    db.product.findFirst({ where: { ...LIVE, stock: { gt: 0 }, images: { isEmpty: false } }, select: { id: true, title: true, images: true, priceCents: true, currency: true, unit: true, seller: { select: { businessName: true, name: true } } }, orderBy: { createdAt: "desc" } }),
  ]);
  const perCat = new Map(counts.map((c) => [c.categoryId, c._count._all]));

  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <p className="hello">Mhoro. Sawubona. Welcome to the market.</p>
            <h1>Farm goods, straight from the <em>people who grow them</em>.</h1>
            <p className="hero-lead">Fresh produce, livestock, inputs and machinery from farmers and suppliers across Zimbabwe. You deal with the seller, and you pay them directly.</p>

            <form className="board glass" action="/market" role="search">
              <label>What do you need?<input name="q" type="search" placeholder="Maize, goats, fertiliser..." autoComplete="off" /></label>
              <label>Category
                <select name="cat" defaultValue="">
                  <option value="">Everything</option>
                  {cats.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
                </select>
              </label>
              <label>Province
                <select name="province" defaultValue="">
                  <option value="">All of Zimbabwe</option>
                  {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </label>
              <button className="btn clay" type="submit"><Icon name="search" /> Find</button>
            </form>

            {cats.length > 0 && (
              <p className="popular">
                <span>Browse:</span>
                {cats.slice(0, 5).map((c) => <a key={c.id} href={`/market?cat=${c.slug}`}>{c.name}</a>)}
              </p>
            )}
          </div>

          <div className="showcase">
            <img className="show-img" src="/brand/hero0.webp" alt="Wheat ready for harvest at sunset" width={1920} height={1280} fetchPriority="high" />
            {live > 0 && <span className="glass show-chip"><span className="pulse" />{live} {live === 1 ? "listing" : "listings"} live now</span>}
            <div className="glass show-pay" aria-hidden="true"><b>Pay the seller</b><span>Cash, EcoCash or bank</span></div>
            {pick && (
              <a className="glass show-card" href={`/p/${pick.id}`}>
                <img src={pick.images[0]} alt="" width={64} height={64} />
                <div><small>Just listed</small><b>{pick.title}</b><span>{formatMoney(pick.priceCents, pick.currency)} / {pick.unit} · {pick.seller.businessName || pick.seller.name}</span></div>
                <Icon name="arrow" />
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="weave" />

      {cats.length > 0 && (
        <section className="band">
          <div className="wrap">
            <SectionHead title="What's in the" accent="market" sub="From seed and feed to tractors and fresh harvests." more="See everything" moreHref="/market" />
            <div className="arches">
              {cats.map((c) => {
                const n = perCat.get(c.id) ?? 0;
                return (
                  <a key={c.id} href={`/market?cat=${c.slug}`} className={CAT_PHOTOS.has(c.slug) ? "arch" : "arch plain"}>
                    {CAT_PHOTOS.has(c.slug) ? <img src={`/brand/cat-${c.slug}.webp`} alt="" width={1000} height={667} loading="lazy" decoding="async" /> : <Icon name={catIcon(c.slug)} />}
                    <span className="glass arch-tag"><strong>{c.name}</strong><small>{n === 0 ? "Nothing listed yet" : `${n} ${n === 1 ? "listing" : "listings"}`}</small></span>
                  </a>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {featured.length > 0 && (
        <section className="band">
          <div className="wrap">
            <SectionHead title="Featured" accent="this week" sub="A hand picked selection from sellers on Dura." more="See all" moreHref="/market" />
            <ProductGrid items={featured} />
          </div>
        </section>
      )}

      <section className="band">
        <div className="wrap">
          <SectionHead title="Just" accent="in" sub="The newest listings from farmers and suppliers." more="See all" moreHref="/market?sort=new" />
          {latest.length > 0 ? <ProductGrid items={latest} /> : <p className="muted">The first products are on their way. <a href="/sell/join">Be one of the first sellers.</a></p>}
        </div>
      </section>

      <section className="band sand">
        <div className="wrap sides">
          <div className="lane buy">
            <h2>Buying on <em>Dura</em></h2>
            <ul>{BUY.map((b) => <li key={b.title}><Icon name={b.icon} /><div><b>{b.title}</b><span>{b.text}</span></div></li>)}</ul>
            <a className="btn" href="/market"><Icon name="store" /> Start shopping</a>
          </div>
          <div className="lane sell">
            <img className="lane-bg" src="/brand/hero1.webp" alt="" width={1920} height={1280} loading="lazy" decoding="async" />
            <h2>Selling on <em>Dura</em></h2>
            <ul>{SELL.map((b) => <li key={b.title} className="glass dark"><Icon name={b.icon} /><div><b>{b.title}</b><span>{b.text}</span></div></li>)}</ul>
            <a className="btn cream" href="/sell/join"><Icon name="sprout" /> Open a shop</a>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap howto">
          <div className="howto-intro">
            <h2>How an order works</h2>
            <p>Simple rules, so nobody is left waiting and everybody knows where they stand.</p>
            <a className="more" href="/how-it-works">Read the full guide <Icon name="arrow" /></a>
          </div>
          <ol>
            <li><div><h3>Find it</h3><p>Search by product, category or province. Every listing shows the price, unit, stock and who is selling.</p></div></li>
            <li><div><h3>Order it your way</h3><p>Choose delivery or collection for each seller. Buying from three sellers makes three separate orders.</p></div></li>
            <li><div><h3>The seller answers within 48 hours</h3><p>They accept, or quote a delivery fee for you to approve. If they say nothing, the order cancels itself and you owe nothing.</p></div></li>
            <li><div><h3>Pay, receive, review</h3><p>Pay the seller by cash, EcoCash or bank. Confirm when your goods arrive, then leave a review.</p></div></li>
          </ol>
        </div>
      </section>
    </>
  );
}
