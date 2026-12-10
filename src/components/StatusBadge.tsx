import type { Fulfilment, OrderStatus } from "@prisma/client";
import { statusLabel } from "@/lib/orderflow";

const TONE: Record<OrderStatus, string> = { PENDING: "gold", QUOTED: "gold", CONFIRMED: "blue", PACKED: "blue", SHIPPED: "blue", DELIVERED: "green", COMPLETED: "green", CANCELLED: "red" };

export function StatusBadge({ status, fulfilment }: { status: OrderStatus; fulfilment?: Fulfilment }) {
  return <span className={`badge ${TONE[status]}`}>{statusLabel(status, fulfilment)}</span>;
}
