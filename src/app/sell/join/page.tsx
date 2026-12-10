import { redirect } from "next/navigation";
import { currentUser, hasShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { OpenShopForm } from "@/components/AccountForms";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Sell on Dura", description: "Open a free shop on Dura and sell produce, livestock, inputs and machinery to buyers across Zimbabwe." };

export default async function Join() {
  const u = await currentUser();
  if (u && hasShop(u)) redirect("/sell");
  const me = u ? await db.user.findUnique({ where: { id: u.id }, select: { businessName: true, province: true, district: true } }) : null;
  return (
    <>
      <section className="hero">
        <div className="wrap join-grid">
          <div>
            <p className="hello">For farmers and suppliers</p>
            <h1>Your harvest deserves a <em>fair price</em>.</h1>
            <p className="hero-lead">Sell directly to households, restaurants, schools and traders. You set the price and keep the relationship. Your account still works for buying too.</p>
            {!u && <div className="row join-cta"><a className="btn lg clay" href="/register?sell=1"><Icon name="store" /> Open my free shop</a><a className="btn ghost lg" href="/login?next=/sell/join">I already have an account</a></div>}
          </div>
          <img className="join-photo" src="/brand/hero1.webp" alt="" width={1920} height={1280} fetchPriority="high" />
        </div>
      </section>
      <div className="weave" />
      {u && u.role !== "ADMIN" && (
        <section className="section">
          <div className="wrap narrow">
            <OpenShopForm defaults={{ businessName: me?.businessName ?? "", province: me?.province ?? "", district: me?.district ?? "" }} />
          </div>
        </section>
      )}
      {u?.role === "ADMIN" && <div className="wrap section"><p className="notice info">Admin accounts cannot sell. Use a separate member account.</p></div>}
      <section className="band">
        <div className="wrap howto">
          <div className="howto-intro">
            <h2>Selling takes three steps</h2>
            <p>There are no listing fees, and buyers pay you directly.</p>
          </div>
          <ol>
            <li><div><h3>Open your shop</h3><p>Tell us your farm or business name and province. Our team checks every new shop, usually within a day.</p></div></li>
            <li><div><h3>List your products</h3><p>Add photos, price per unit, bulk prices, stock and minimum order. Choose whether you deliver, let buyers collect, or both.</p></div></li>
            <li><div><h3>Take orders</h3><p>You get an alert for every order. Accept it, quote delivery if needed, and get paid directly.</p></div></li>
          </ol>
        </div>
      </section>
    </>
  );
}
