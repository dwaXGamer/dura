import "server-only";
import type { Order, OrderItem, OrderStatus, Prisma } from "@prisma/client";
import { db } from "./db";
import { restocksOnCancel } from "./orderflow";

type Tx = Prisma.TransactionClient;

/**
 * The one place an order changes status. Guards against two people moving the same order at once
 * (the update only applies if the status is still what we read), puts stock back on cancel,
 * and writes the history line. Returns false when someone else got there first.
 */
export async function applyStatus(
  tx: Tx,
  order: Pick<Order, "id" | "status" | "paymentMethod" | "paymentStatus"> & { items: Pick<OrderItem, "productId" | "quantity">[] },
  to: OrderStatus,
  by: { userId: string | null; note?: string | null },
  extra: Prisma.OrderUpdateManyMutationInput = {},
): Promise<boolean> {
  const now = new Date();
  const cashPaidOnHandover = to === "COMPLETED" && order.paymentMethod === "CASH_ON_DELIVERY" && order.paymentStatus === "UNPAID";
  const res = await tx.order.updateMany({
    where: { id: order.id, status: order.status },
    data: { ...extra, status: to, statusAt: now, ...(cashPaidOnHandover ? { paymentStatus: "PAID", paidAt: now } : {}) },
  });
  if (res.count !== 1) return false;
  if (to === "CANCELLED" && restocksOnCancel(order.status)) {
    for (const it of order.items) await tx.product.update({ where: { id: it.productId }, data: { stock: { increment: it.quantity } } });
  }
  await tx.orderEvent.create({ data: { orderId: order.id, status: to, note: by.note || null, byUserId: by.userId } });
  return true;
}

export async function moveWithTx(orderId: string, to: OrderStatus, by: { userId: string | null; note?: string | null }, extra: Prisma.OrderUpdateManyMutationInput = {}): Promise<boolean> {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: { select: { productId: true, quantity: true } } } });
  if (!order) return false;
  return db.$transaction((tx) => applyStatus(tx, order, to, by, extra));
}
