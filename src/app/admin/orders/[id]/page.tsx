import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { loadOrder } from "@/lib/orders";
import { OrderView } from "@/components/OrderView";

export const metadata = { title: "Order" };

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const o = await loadOrder((await params).id);
  if (!o) notFound();
  return <OrderView o={o} actor="ADMIN" back="/admin/orders" />;
}
