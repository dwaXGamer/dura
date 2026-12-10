import { notFound } from "next/navigation";
import { requireBuyer } from "@/lib/auth";
import { loadOrder } from "@/lib/orders";
import { OrderView } from "@/components/OrderView";

export const metadata = { title: "Order" };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ placed?: string }> }) {
  const { id } = await params;
  const user = await requireBuyer(`/orders/${id}`);
  const o = await loadOrder(id);
  if (!o || o.buyerId !== user.id) notFound();
  const placed = (await searchParams).placed === "1";
  return (
    <div className="me-page">
      {placed && <p className="notice ok">Order placed. {o.seller.businessName || o.seller.name} has been told and will accept it soon.</p>}
      <OrderView o={o} actor="BUYER" back="/orders" />
    </div>
  );
}
