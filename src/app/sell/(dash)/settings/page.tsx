import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { ShopForm } from "@/components/AccountForms";

export const metadata = { title: "Shop settings" };

export default async function ShopSettings() {
  const me = await requireShop();
  const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  return (
    <>
      <div className="page-head"><div><h1>Shop settings</h1><p>Your name, photo and phone are in <a href="/account">account settings</a>.</p></div></div>
      <ShopForm s={{ businessName: u.businessName ?? "", bio: u.bio ?? "", offersDelivery: u.offersDelivery, offersCollection: u.offersCollection, deliveryNote: u.deliveryNote ?? "", payEcocash: u.payEcocash ?? "", payBank: u.payBank ?? "" }} />
    </>
  );
}
