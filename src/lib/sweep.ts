import "server-only";
import { after } from "next/server";
import { db } from "./db";
import { hit } from "./ratelimit";
import { notify } from "./notify";
import { flushOutbox } from "./messaging";
import { moveWithTx } from "./orderops";
import { AUTOCOMPLETE_DAYS, EXPIRE_HOURS } from "./orderflow";

/**
 * Housekeeping that would otherwise need someone to remember it:
 *  - orders the supplier never answered, and delivery quotes the buyer never answered, are cancelled
 *    after 48 hours and their stock goes back on sale
 *  - delivered orders with no problem reported complete themselves after 7 days
 *  - failed SMS, WhatsApp and email messages are retried
 * Runs from the daily cron (/api/cron/sweep) and, at most every 10 minutes, after order pages load.
 */
export async function sweep(now = new Date()): Promise<{ expired: number; completed: number }> {
  const expireBefore = new Date(now.getTime() - EXPIRE_HOURS * 3600_000);
  const completeBefore = new Date(now.getTime() - AUTOCOMPLETE_DAYS * 86400_000);
  const [stale, delivered] = await Promise.all([
    db.order.findMany({ where: { status: { in: ["PENDING", "QUOTED"] }, statusAt: { lt: expireBefore } }, select: { id: true, number: true, status: true, buyerId: true, sellerId: true }, take: 200 }),
    db.order.findMany({ where: { status: "DELIVERED", statusAt: { lt: completeBefore }, OR: [{ dispute: null }, { dispute: { status: "RESOLVED" } }] }, select: { id: true, number: true, buyerId: true, sellerId: true }, take: 200 }),
  ]);
  let expired = 0;
  for (const o of stale) {
    const why = o.status === "PENDING" ? `The supplier did not respond within ${EXPIRE_HOURS} hours.` : `The delivery fee was not approved within ${EXPIRE_HOURS} hours.`;
    if (!(await moveWithTx(o.id, "CANCELLED", { userId: null, note: `Cancelled automatically. ${why}` }))) continue;
    expired++;
    await notify(o.buyerId, `Order ${o.number} cancelled`, `${why} Nothing is owed. You can order again or try another supplier.`, `/orders/${o.id}`, { alert: true });
    await notify(o.sellerId, `Order ${o.number} cancelled`, `${why} The stock is back on sale.`, `/sell/orders/${o.id}`);
  }
  let completed = 0;
  for (const o of delivered) {
    if (!(await moveWithTx(o.id, "COMPLETED", { userId: null, note: `Completed automatically ${AUTOCOMPLETE_DAYS} days after delivery.` }))) continue;
    completed++;
    await notify(o.buyerId, `Order ${o.number} completed`, "It was delivered a week ago, so we closed it. You can still leave a review or report a problem for 7 more days.", `/orders/${o.id}`);
    await notify(o.sellerId, `Order ${o.number} completed`, "The order closed automatically a week after delivery.", `/sell/orders/${o.id}`);
  }
  await flushOutbox();
  return { expired, completed };
}

/** Cheap trigger for pages: runs the sweep after the response, at most once every 10 minutes. */
export function sweepSoon(): void {
  try {
    after(async () => {
      if (await hit("sweep:run", 1, 600)) await sweep();
    });
  } catch {
    /* outside a request, nothing to do */
  }
}
