import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { DashSide } from "@/components/DashSide";

export const metadata = { robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin("/admin");
  const disputes = await db.dispute.count({ where: { status: "OPEN" } });
  const pending = await db.user.count({ where: { shopStatus: "PENDING" } });
  return (
    <div className="wrap dash">
      <DashSide title="Admin" links={[
        { href: "/admin", label: "Overview", icon: "chart", exact: true },
        { href: "/admin/users", label: "Users", icon: "users", count: pending },
        { href: "/admin/products", label: "Products", icon: "tag" },
        { href: "/admin/orders", label: "Orders", icon: "box" },
        { href: "/admin/disputes", label: "Disputes", icon: "shield", count: disputes },
        { href: "/admin/outbox", label: "Sent messages", icon: "send" },
        { href: "/admin/categories", label: "Categories", icon: "grid" },
        { href: "/admin/reviews", label: "Reviews", icon: "star" },
        { href: "/admin/activity", label: "Activity log", icon: "shield" },
        { href: "/messages", label: "Messages", icon: "chat" },
      ]} />
      <div>{children}</div>
    </div>
  );
}
