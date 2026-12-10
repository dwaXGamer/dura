import { notFound } from "next/navigation";
import { requireShop } from "@/lib/auth";
import { loadOrder } from "@/lib/orders";
import { OrderView } from "@/components/OrderView";

export const metadata = { title: "Order" };

export default async function SellOrder({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireShop();
  const o = await loadOrder((await params).id);
  if (!o || o.sellerId !== user.id) notFound();
  return <OrderView o={o} actor="SUPPLIER" back="/sell/orders" />;
}
