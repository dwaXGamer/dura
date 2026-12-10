import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";

/** Orders where the next step is the buyer's: approve a delivery fee, send a payment reference, or confirm receipt. */
export function waitingOnBuyer(buyerId: string): Prisma.OrderWhereInput {
  return {
    buyerId,
    OR: [
      { status: "QUOTED" },
      { status: { in: ["SHIPPED", "DELIVERED"] }, dispute: null },
      { status: { in: ["CONFIRMED", "PACKED"] }, paymentMethod: { not: "CASH_ON_DELIVERY" }, paymentStatus: "UNPAID", paymentRef: null },
    ],
  };
}

/** What the buyer has to do next on an order, or null when it is the seller's turn. */
export function buyerTodo(o: { status: string; paymentMethod: string; paymentStatus: string; paymentRef: string | null; fulfilment: string; dispute?: unknown }): string | null {
  if (o.status === "QUOTED") return "Approve the delivery fee";
  if ((o.status === "SHIPPED" || o.status === "DELIVERED") && !o.dispute) return o.fulfilment === "COLLECTION" && o.status === "SHIPPED" ? "Collect it, then confirm" : "Confirm you received it";
  if ((o.status === "CONFIRMED" || o.status === "PACKED") && o.paymentMethod !== "CASH_ON_DELIVERY" && o.paymentStatus === "UNPAID" && !o.paymentRef) return "Pay and add your reference";
  return null;
}

export const OPEN_STATUSES = ["PENDING", "QUOTED", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"] as const;

/** Products from completed orders that the buyer has not reviewed yet. */
export async function reviewsToWrite(buyerId: string) {
  const items = await db.orderItem.findMany({
    where: { order: { buyerId, status: "COMPLETED" } },
    select: { id: true, orderId: true, productId: true, title: true, order: { select: { number: true, statusAt: true, seller: { select: { businessName: true, name: true } } } }, product: { select: { images: true } } },
    orderBy: { order: { statusAt: "desc" } },
    take: 200,
  });
  if (items.length === 0) return [];
  const done = await db.review.findMany({ where: { userId: buyerId, orderId: { in: [...new Set(items.map((i) => i.orderId))] } }, select: { orderId: true, productId: true } });
  const key = new Set(done.map((d) => `${d.orderId}:${d.productId}`));
  return items.filter((i) => !key.has(`${i.orderId}:${i.productId}`));
}
