import "server-only";
import { cache } from "react";
import { db } from "./db";

export const headerCounts = cache(async (userId: string) => {
  const [cart, messages, notes] = await Promise.all([
    db.cartItem.count({ where: { userId } }),
    db.message.count({ where: { toId: userId, readAt: null } }),
    db.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { cart, messages, notes };
});
