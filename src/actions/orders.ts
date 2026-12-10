"use server";

import { randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { DisputeReason, Fulfilment, OrderStatus, PaymentMethod } from "@prisma/client";
import { db } from "@/lib/db";
import { canBuy, requireUser } from "@/lib/auth";
import { loadCart } from "@/lib/cart";
import { notify } from "@/lib/notify";
import { audit } from "@/lib/audit";
import { applyStatus } from "@/lib/orderops";
import { canDispute, canMove, statusLabel, EXPIRE_HOURS, type Actor } from "@/lib/orderflow";
import { normalisePhone, str, type FormState } from "@/lib/form";
import { isProvince } from "@/lib/zw";
import { orderNumber } from "@/lib/text";
import { formatMoney, parseMoney } from "@/lib/money";

const METHODS: PaymentMethod[] = ["CASH_ON_DELIVERY", "ECOCASH", "BANK_TRANSFER"];

class StockError extends Error {}

export async function placeOrder(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!canBuy(user)) return { ok: false, message: "Admin accounts cannot place orders." };
  const fields = {
    deliveryName: str(form, "deliveryName", 120),
    deliveryPhone: str(form, "deliveryPhone", 30),
    deliveryAddress: str(form, "deliveryAddress", 300),
    deliveryCity: str(form, "deliveryCity", 80),
    province: str(form, "province", 60),
    notes: str(form, "notes", 1000),
    paymentMethod: str(form, "paymentMethod", 30),
  };
  const cart = await loadCart(user.id);
  if (cart.items.length === 0) return { ok: false, message: "Your cart is empty." };
  if (cart.problems.length > 0) return { ok: false, message: cart.problems[0]!.msg, fields };

  // Delivery or collection, chosen per supplier
  const ways = new Map<string, Fulfilment>();
  for (const g of cart.groups) {
    const pick = str(form, `fulfil:${g.key}`, 20);
    const way: Fulfilment | null = pick === "COLLECTION" && g.seller.offersCollection ? "COLLECTION" : pick === "DELIVERY" && g.seller.offersDelivery ? "DELIVERY" : null;
    if (!way) return { ok: false, message: `Choose delivery or collection for ${g.seller.businessName || g.seller.name}.`, fields };
    ways.set(g.key, way);
    (fields as Record<string, string>)[`fulfil:${g.key}`] = way;
  }
  const anyDelivery = [...ways.values()].includes("DELIVERY");

  if (fields.deliveryName.length < 2) return { ok: false, message: "Enter who will receive or collect the order.", fields };
  const phone = normalisePhone(fields.deliveryPhone);
  if (!phone) return { ok: false, message: "Enter a valid phone number.", fields };
  if (anyDelivery && fields.deliveryAddress.length < 5) return { ok: false, message: "Enter the delivery address.", fields };
  if (anyDelivery && fields.deliveryCity.length < 2) return { ok: false, message: "Enter the town or city.", fields };
  if (!isProvince(fields.province)) return { ok: false, message: "Choose a province.", fields };
  const method = METHODS.find((m) => m === fields.paymentMethod);
  if (!method) return { ok: false, message: "Choose how you will pay.", fields };

  let created: { id: string; number: string; sellerId: string; total: string; way: Fulfilment }[] = [];
  try {
    created = await db.$transaction(async (tx) => {
      const out: typeof created = [];
      for (const g of cart.groups) {
        for (const it of g.items) {
          // Conditional decrement: fails if someone else bought the stock first.
          const res = await tx.product.updateMany({
            where: { id: it.productId, status: "PUBLISHED", stock: { gte: it.quantity } },
            data: { stock: { decrement: it.quantity } },
          });
          if (res.count !== 1) throw new StockError(`${it.product.title} just sold out or changed. Check your cart.`);
        }
        const way = ways.get(g.key)!;
        const order = await tx.order.create({
          data: {
            number: orderNumber(() => randomInt(0, 1_000_000) / 1_000_000),
            buyerId: user.id, sellerId: g.seller.id, paymentMethod: method, currency: g.currency, fulfilment: way,
            subtotalCents: g.subtotal, deliveryCents: 0, totalCents: g.subtotal,
            deliveryName: fields.deliveryName, deliveryPhone: phone,
            deliveryAddress: way === "DELIVERY" ? fields.deliveryAddress : null, deliveryCity: way === "DELIVERY" ? fields.deliveryCity : null,
            province: fields.province, notes: fields.notes || null,
            items: { create: g.items.map((it) => ({
              productId: it.productId, title: it.product.title, unit: it.product.unit, quantity: it.quantity,
              unitPriceCents: it.unitPriceCents, totalCents: it.lineCents,
            })) },
            events: { create: { status: "PENDING", byUserId: user.id, note: way === "COLLECTION" ? "Order placed for collection" : "Order placed for delivery" } },
          },
        });
        out.push({ id: order.id, number: order.number, sellerId: g.seller.id, total: formatMoney(order.totalCents, order.currency), way });
      }
      await tx.cartItem.deleteMany({ where: { userId: user.id } });
      return out;
    });
  } catch (e) {
    if (e instanceof StockError) return { ok: false, message: e.message, fields };
    throw e;
  }

  for (const o of created) {
    await notify(o.sellerId, `New order ${o.number}`, `${user.name} ordered ${o.total} for ${o.way === "COLLECTION" ? "collection" : "delivery"}. Accept it within ${EXPIRE_HOURS} hours or it is cancelled.`, `/sell/orders/${o.id}`, { alert: true });
  }
  await audit(user.id, "order.place", created.map((o) => o.number).join(","));
  revalidatePath("/", "layout");
  redirect(created.length === 1 ? `/orders/${created[0]!.id}?placed=1` : "/orders?placed=1");
}

async function loadFor(id: string) {
  return db.order.findUnique({ where: { id: id.slice(0, 40) }, include: { items: { select: { productId: true, quantity: true } }, dispute: { select: { status: true } } } });
}

function actorOf(user: { id: string; role: string }, o: { buyerId: string; sellerId: string }): Actor | null {
  return user.role === "ADMIN" ? "ADMIN" : o.buyerId === user.id ? "BUYER" : o.sellerId === user.id ? "SUPPLIER" : null;
}

/**
 * Supplier accepts a new order. For delivery orders they can add a delivery fee: with a fee the order waits
 * for the buyer to approve it (QUOTED); without one it is confirmed straight away.
 */
export async function acceptOrder(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const order = await loadFor(str(form, "orderId", 40));
  if (!order || order.sellerId !== user.id || order.status !== "PENDING") return { ok: false, message: "This order can no longer be accepted." };
  const feeRaw = str(form, "deliveryFee", 20);
  const fee = order.fulfilment === "DELIVERY" && feeRaw ? parseMoney(feeRaw) : 0;
  if (fee === null) return { ok: false, message: "Enter the delivery fee like 5.00, or leave it empty for free delivery." };
  const note = str(form, "note", 500);
  const to: OrderStatus = fee > 0 ? "QUOTED" : "CONFIRMED";
  const ok = await db.$transaction((tx) => applyStatus(tx, order, to, {
    userId: user.id,
    note: fee > 0 ? `Delivery fee ${formatMoney(fee, order.currency)} proposed${note ? `. ${note}` : ""}` : note || (order.fulfilment === "DELIVERY" ? "Accepted with free delivery" : "Accepted"),
  }, { deliveryCents: fee, totalCents: order.subtotalCents + fee }));
  if (!ok) return { ok: false, message: "Someone else changed this order. Refresh the page." };
  const total = formatMoney(order.subtotalCents + fee, order.currency);
  await notify(order.buyerId,
    fee > 0 ? `Approve delivery fee for ${order.number}` : `Order ${order.number} accepted`,
    fee > 0 ? `The supplier can deliver for ${formatMoney(fee, order.currency)}, making ${total} in total. Approve it within ${EXPIRE_HOURS} hours or the order is cancelled.` : `The supplier accepted your order. Total ${total}.`,
    `/orders/${order.id}`, { alert: true });
  await audit(user.id, "order.accept", order.number, { fee });
  revalidatePath("/", "layout");
  return { ok: true, message: fee > 0 ? "Delivery fee sent to the buyer for approval." : "Order accepted." };
}

/** Every other status change, checked against the rules in lib/orderflow. */
export async function moveOrder(form: FormData): Promise<void> {
  const user = await requireUser();
  const to = String(form.get("to") || "") as OrderStatus;
  const note = str(form, "note", 500);
  const courier = str(form, "courier", 100);
  const tracking = str(form, "tracking", 100);

  const order = await loadFor(str(form, "orderId", 40));
  if (!order) return;
  const actor = actorOf(user, order);
  if (!actor || !canMove(actor, order.status, to)) return;
  // Suppliers accept through acceptOrder so the delivery fee is always decided
  if (actor === "SUPPLIER" && order.status === "PENDING" && to !== "CANCELLED") return;

  const ok = await db.$transaction((tx) => applyStatus(tx, order, to, { userId: user.id, note }, { ...(courier ? { courier } : {}), ...(tracking ? { tracking } : {}) }));
  if (!ok) return;

  const label = statusLabel(to, order.fulfilment);
  const important = to === "SHIPPED" || to === "CANCELLED" || (to === "CONFIRMED" && order.status === "QUOTED");
  if (actor !== "BUYER") {
    const msg = to === "SHIPPED" && order.fulfilment === "COLLECTION" ? "Your order is ready to collect." : to === "SHIPPED" ? "Your order is on the way." : `Your order is now "${label.toLowerCase()}".`;
    await notify(order.buyerId, `Order ${order.number}: ${label}`, note || msg, `/orders/${order.id}`, { alert: important });
  }
  if (actor !== "SUPPLIER") {
    const msg = to === "COMPLETED" ? "The buyer confirmed they received the order." : to === "CONFIRMED" ? "The buyer approved the delivery fee. Go ahead and prepare the order." : `The order is now "${label.toLowerCase()}".`;
    await notify(order.sellerId, `Order ${order.number}: ${label}`, note || msg, `/sell/orders/${order.id}`, { alert: important });
  }
  await audit(user.id, "order.status", order.number, { from: order.status, to });
  revalidatePath("/", "layout");
}

/** The supplier (or an admin) records that money arrived, or that a refund was paid back. */
export async function setPayment(form: FormData): Promise<void> {
  const user = await requireUser();
  const order = await loadFor(str(form, "orderId", 40));
  if (!order) return;
  const actor = actorOf(user, order);
  if (actor !== "SUPPLIER" && actor !== "ADMIN") return;
  const op = str(form, "op", 10);
  const now = new Date();
  let note: string;
  if (op === "paid" && order.paymentStatus === "UNPAID" && order.status !== "CANCELLED") {
    const res = await db.order.updateMany({ where: { id: order.id, paymentStatus: "UNPAID" }, data: { paymentStatus: "PAID", paidAt: now } });
    if (res.count !== 1) return;
    note = `Payment of ${formatMoney(order.totalCents, order.currency)} received`;
  } else if (op === "refunded" && order.paymentStatus === "PAID" && order.status === "CANCELLED") {
    const res = await db.order.updateMany({ where: { id: order.id, paymentStatus: "PAID" }, data: { paymentStatus: "REFUNDED" } });
    if (res.count !== 1) return;
    note = "Payment refunded to the buyer";
  } else return;
  await db.orderEvent.create({ data: { orderId: order.id, status: order.status, note, byUserId: user.id } });
  await notify(order.buyerId, `Order ${order.number}: ${op === "paid" ? "payment received" : "refund sent"}`, `${note}.`, `/orders/${order.id}`);
  await audit(user.id, `order.${op}`, order.number);
  revalidatePath("/", "layout");
}

/** After paying by EcoCash or bank, the buyer gives the reference so the supplier can match it. */
export async function submitPaymentRef(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const order = await loadFor(str(form, "orderId", 40));
  if (!order || order.buyerId !== user.id) return { ok: false, message: "Order not found." };
  if (order.paymentMethod === "CASH_ON_DELIVERY" || order.paymentStatus !== "UNPAID" || ["PENDING", "QUOTED", "CANCELLED"].includes(order.status)) {
    return { ok: false, message: "A payment reference is not needed for this order right now." };
  }
  const ref = str(form, "paymentRef", 120);
  if (ref.length < 4) return { ok: false, message: "Enter the transaction reference from your EcoCash or bank message." };
  await db.order.update({ where: { id: order.id }, data: { paymentRef: ref } });
  await db.orderEvent.create({ data: { orderId: order.id, status: order.status, note: `Buyer says they paid. Reference: ${ref}`, byUserId: user.id } });
  await notify(order.sellerId, `Payment sent for ${order.number}`, `The buyer says they paid ${formatMoney(order.totalCents, order.currency)}, reference ${ref}. Check it arrived, then mark the order paid.`, `/sell/orders/${order.id}`, { alert: true });
  revalidatePath(`/orders/${order.id}`);
  return { ok: true, message: "Thanks. The supplier has been told to check for your payment." };
}

const REASONS: DisputeReason[] = ["NOT_RECEIVED", "SHORT", "DAMAGED", "NOT_AS_DESCRIBED", "OTHER"];

export async function openDispute(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const order = await loadFor(str(form, "orderId", 40));
  if (!order || order.buyerId !== user.id) return { ok: false, message: "Order not found." };
  if (order.dispute) return { ok: false, message: "A problem is already reported for this order." };
  if (!canDispute(order.status, order.statusAt)) return { ok: false, message: "Problems can be reported once goods are on the way, and up to 7 days after completing." };
  const reason = REASONS.find((r) => r === str(form, "reason", 30));
  const details = str(form, "details", 2000);
  if (!reason) return { ok: false, message: "Choose what went wrong." };
  if (details.length < 10) return { ok: false, message: "Describe what happened in a sentence or two." };
  await db.dispute.create({ data: { orderId: order.id, openedById: user.id, reason, details } });
  await db.orderEvent.create({ data: { orderId: order.id, status: order.status, note: "Buyer reported a problem. The order will not complete automatically until the Dura team decides.", byUserId: user.id } });
  await notify(order.sellerId, `Problem reported on ${order.number}`, `The buyer reported a problem: "${details.slice(0, 200)}". Reply in messages; the Dura team will decide.`, `/sell/orders/${order.id}`, { alert: true });
  const admins = await db.user.findMany({ where: { role: "ADMIN", status: "ACTIVE" }, select: { id: true } });
  await Promise.all(admins.map((a) => notify(a.id, `Dispute on ${order.number}`, details.slice(0, 300), `/admin/disputes`)));
  await audit(user.id, "order.dispute", order.number, { reason });
  revalidatePath("/", "layout");
  return { ok: true, message: "Problem reported. The Dura team will look at it and contact you both." };
}

export async function submitReview(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const orderId = String(form.get("orderId") || "").slice(0, 40);
  const productId = String(form.get("productId") || "").slice(0, 40);
  const rating = Number(form.get("rating"));
  const comment = str(form, "comment", 2000);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, message: "Choose 1 to 5 stars." };
  const order = await db.order.findFirst({ where: { id: orderId, buyerId: user.id, status: "COMPLETED", items: { some: { productId } } }, select: { id: true, sellerId: true, number: true } });
  if (!order) return { ok: false, message: "You can review products from completed orders only." };
  const exists = await db.review.findUnique({ where: { orderId_productId: { orderId, productId } } });
  if (exists) return { ok: false, message: "You already reviewed this product for this order." };
  await db.$transaction(async (tx) => {
    await tx.review.create({ data: { orderId, productId, userId: user.id, rating, comment: comment || null } });
    const agg = await tx.review.aggregate({ where: { productId, hidden: false }, _avg: { rating: true }, _count: true });
    await tx.product.update({ where: { id: productId }, data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count } });
  });
  await notify(order.sellerId, "New review", `${user.name.split(" ")[0]} gave ${rating} ${rating === 1 ? "star" : "stars"} on order ${order.number}.`, "/sell/reviews");
  revalidatePath(`/orders/${orderId}`);
  return { ok: true, message: "Thank you for your review." };
}
