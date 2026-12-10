import type { Fulfilment, OrderStatus } from "@prisma/client";

/** Who may move an order and where. Everything else is refused. */
export type Actor = "BUYER" | "SUPPLIER" | "ADMIN";

/** Unanswered orders and unanswered delivery quotes are cancelled after this. */
export const EXPIRE_HOURS = 48;
/** Delivered orders complete themselves after this if the buyer does not confirm or report a problem. */
export const AUTOCOMPLETE_DAYS = 7;
/** Buyers can report a problem until this long after an order is completed. */
export const DISPUTE_DAYS = 7;

const SUPPLIER_NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  // PENDING to CONFIRMED or QUOTED goes through acceptOrder, which sets the delivery fee
  PENDING: ["CONFIRMED", "QUOTED", "CANCELLED"],
  QUOTED: ["CANCELLED"],
  CONFIRMED: ["PACKED", "SHIPPED", "CANCELLED"],
  PACKED: ["SHIPPED", "DELIVERED"],
  SHIPPED: ["DELIVERED"],
};

const BUYER_NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  PENDING: ["CANCELLED"],
  QUOTED: ["CONFIRMED", "CANCELLED"],
  SHIPPED: ["COMPLETED"],
  DELIVERED: ["COMPLETED"],
};

const ADMIN_NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  QUOTED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PACKED", "SHIPPED", "CANCELLED"],
  PACKED: ["SHIPPED", "DELIVERED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "COMPLETED"],
  DELIVERED: ["COMPLETED"],
};

export function nextStatuses(actor: Actor, from: OrderStatus): OrderStatus[] {
  const table = actor === "BUYER" ? BUYER_NEXT : actor === "SUPPLIER" ? SUPPLIER_NEXT : ADMIN_NEXT;
  return table[from] ?? [];
}

export function canMove(actor: Actor, from: OrderStatus, to: OrderStatus): boolean {
  return nextStatuses(actor, from).includes(to);
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "Waiting for supplier",
  QUOTED: "Delivery fee to approve",
  CONFIRMED: "Confirmed",
  PACKED: "Packed",
  SHIPPED: "On the way",
  DELIVERED: "Delivered",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

/** Same as STATUS_LABEL but worded for collection orders where it differs. */
export function statusLabel(status: OrderStatus, fulfilment: Fulfilment = "DELIVERY"): string {
  if (fulfilment === "COLLECTION") {
    if (status === "SHIPPED") return "Ready to collect";
    if (status === "DELIVERED") return "Collected";
  }
  return STATUS_LABEL[status];
}

export function actionLabel(to: OrderStatus, actor: Actor, fulfilment: Fulfilment = "DELIVERY"): string {
  switch (to) {
    case "CONFIRMED": return actor === "BUYER" ? "Accept delivery fee" : "Accept order";
    case "PACKED": return "Mark packed";
    case "SHIPPED": return fulfilment === "COLLECTION" ? "Ready to collect" : "Mark on the way";
    case "DELIVERED": return fulfilment === "COLLECTION" ? "Mark collected" : "Mark delivered";
    case "COMPLETED": return "I received it";
    case "CANCELLED": return "Cancel order";
    default: return statusLabel(to, fulfilment);
  }
}

/** Steps shown on the order tracker, in order. QUOTED shows as the first step. */
export const TRACK: OrderStatus[] = ["PENDING", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED", "COMPLETED"];

/** Stock goes back on the shelf only if the goods never left. */
export function restocksOnCancel(from: OrderStatus): boolean {
  return from === "PENDING" || from === "QUOTED" || from === "CONFIRMED" || from === "PACKED";
}

/** A buyer can report a problem once goods are on the way, and for a while after completing. */
export function canDispute(status: OrderStatus, statusAt: Date, now = new Date()): boolean {
  if (status === "SHIPPED" || status === "DELIVERED") return true;
  if (status === "COMPLETED") return now.getTime() - statusAt.getTime() <= DISPUTE_DAYS * 86400_000;
  return false;
}

/** True when an order has waited too long for the next person and should be closed automatically. */
export function isStale(status: OrderStatus, statusAt: Date, now = new Date()): "expire" | "complete" | null {
  const age = now.getTime() - statusAt.getTime();
  if ((status === "PENDING" || status === "QUOTED") && age > EXPIRE_HOURS * 3600_000) return "expire";
  if (status === "DELIVERED" && age > AUTOCOMPLETE_DAYS * 86400_000) return "complete";
  return null;
}
