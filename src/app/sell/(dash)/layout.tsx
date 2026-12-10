import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { DashSide } from "@/components/DashSide";

export default async function SellLayout({ children }: { children: React.ReactNode }) {
  const user = await requireShop("/sell");
  const pending = await db.order.count({ where: { sellerId: user.id, status: { in: ["PENDING", "QUOTED"] } } });
  return (
    <div className="wrap dash">
      <DashSide title="My shop" links={[
        { href: "/sell", label: "Overview", icon: "chart", exact: true },
        { href: "/sell/products", label: "Products", icon: "tag" },
        { href: "/sell/orders", label: "Orders", icon: "box", count: pending },
        { href: "/sell/reviews", label: "Reviews", icon: "star" },
        { href: "/messages", label: "Messages", icon: "chat" },
        { href: `/s/${user.id}`, label: "My storefront", icon: "store" },
        { href: "/sell/settings", label: "Shop settings", icon: "user" },
        { href: "/orders", label: "My purchases", icon: "cart" },
      ]} />
      <div>
        {user.shopStatus === "SUSPENDED" && <p className="notice err"><strong>Your shop is suspended.</strong> Your products are hidden from the market. Message the Dura team if you want this reviewed. You can still buy.</p>}
        {user.shopStatus === "PENDING" && <p className="notice warn"><strong>Waiting for approval.</strong> You can set up your products now. Buyers will see them once our team approves your shop.</p>}
        {children}
      </div>
    </div>
  );
}
