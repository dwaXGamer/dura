import "server-only";
import { db } from "./db";

export async function loadOrder(id: string) {
  return db.order.findUnique({
    where: { id: id.slice(0, 40) },
    include: {
      items: { include: { product: { select: { images: true } } } },
      events: { orderBy: { createdAt: "asc" } },
      reviews: true,
      dispute: true,
      buyer: { select: { id: true, name: true, email: true, phone: true } },
      seller: { select: { id: true, name: true, businessName: true, phone: true, district: true, province: true, payEcocash: true, payBank: true } },
    },
  });
}
export type FullOrder = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;
