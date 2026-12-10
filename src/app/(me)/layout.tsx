import { canBuy, hasShop, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { OPEN_STATUSES, reviewsToWrite, waitingOnBuyer } from "@/lib/buyer";
import { DashSide } from "@/components/DashSide";

export default async function MeLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Admins only use the account and notification pages here, without the buyer menu.
  if (!canBuy(user)) return <div className="wrap section">{children}</div>;
  const [open, waiting, unread, toReview] = await Promise.all([
    db.order.count({ where: { buyerId: user.id, status: { in: [...OPEN_STATUSES] } } }),
    db.order.count({ where: waitingOnBuyer(user.id) }),
    db.notification.count({ where: { userId: user.id, readAt: null } }),
    reviewsToWrite(user.id).then((r) => r.length),
  ]);
  return (
    <div className="wrap dash">
      <DashSide title="My Dura" links={[
        { href: "/me", label: "Overview", icon: "home", exact: true, count: waiting },
        { href: "/orders", label: "My orders", icon: "box", count: open },
        { href: "/cart", label: "Cart", icon: "cart" },
        { href: "/me/spending", label: "Spending", icon: "chart" },
        { href: "/me/reviews", label: "Reviews", icon: "star", count: toReview },
        { href: "/me/shops", label: "Shops near you", icon: "pin" },
        { href: "/messages", label: "Messages", icon: "chat" },
        { href: "/notifications", label: "Notifications", icon: "bell", count: unread },
        { href: "/account", label: "Account", icon: "user" },
        { href: "/me/help", label: "Help", icon: "shield" },
        hasShop(user) ? { href: "/sell", label: "My shop", icon: "store" } : { href: "/sell/join", label: "Open a shop", icon: "sprout" },
      ]} />
      <div className="me-main">{children}</div>
    </div>
  );
}
