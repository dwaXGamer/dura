"use server";

import { revalidatePath } from "next/cache";
import type { DisputeOutcome, ShopStatus, UserStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { applyStatus } from "@/lib/orderops";
import { formatMoney } from "@/lib/money";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { str } from "@/lib/form";
import { slugify } from "@/lib/text";

const admin = () => requireAdmin();

/** Suspends or restores the whole account (cannot sign in while suspended). */
export async function setUserStatus(form: FormData): Promise<void> {
  const me = await admin();
  const id = str(form, "id", 40);
  const to = str(form, "to", 20) as UserStatus;
  if (!["ACTIVE", "SUSPENDED"].includes(to) || id === me.id) return;
  const u = await db.user.findUnique({ where: { id } });
  if (!u || u.role === "ADMIN") return;
  await db.user.update({ where: { id }, data: { status: to } });
  if (to === "SUSPENDED") await db.session.deleteMany({ where: { userId: id } });
  await audit(me.id, to === "ACTIVE" ? "admin.user_restore" : "admin.user_suspend", u.email);
  revalidatePath("/", "layout");
}

/** Approves, suspends or restores a member's shop. Their buying is not affected. */
export async function setShopStatus(form: FormData): Promise<void> {
  const me = await admin();
  const id = str(form, "id", 40);
  const to = str(form, "to", 20) as ShopStatus;
  if (!["ACTIVE", "SUSPENDED"].includes(to)) return;
  const u = await db.user.findUnique({ where: { id } });
  if (!u || u.role === "ADMIN" || u.shopStatus === "NONE" || u.shopStatus === to) return;
  await db.user.update({ where: { id }, data: { shopStatus: to } });
  if (to === "ACTIVE") {
    await notify(id, u.shopStatus === "PENDING" ? "Your shop is approved" : "Your shop is open again",
      "Your published products are now visible on the market. Happy selling!", "/sell/products", { alert: true });
  } else {
    await notify(id, "Your shop was suspended", "Your products are hidden from the market. Reply in messages if you want this reviewed. You can still buy.", "/sell", { alert: true });
  }
  const action = to === "ACTIVE" ? (u.shopStatus === "PENDING" ? "admin.shop_approve" : "admin.shop_restore") : "admin.shop_suspend";
  await audit(me.id, action, u.email);
  revalidatePath("/", "layout");
}

/**
 * Decides a reported problem.
 *  REFUND_BUYER: the order is cancelled; if the buyer already paid, the supplier must pay it back and mark it refunded.
 *  RELEASE_SUPPLIER: the order is completed as normal.
 */
export async function resolveDispute(form: FormData): Promise<void> {
  const me = await admin();
  const id = str(form, "id", 40);
  const outcome = str(form, "outcome", 20) as DisputeOutcome;
  const resolution = str(form, "resolution", 2000);
  if (!["REFUND_BUYER", "RELEASE_SUPPLIER"].includes(outcome) || resolution.length < 5) return;
  const d = await db.dispute.findUnique({ where: { id }, include: { order: { include: { items: { select: { productId: true, quantity: true } } } } } });
  if (!d || d.status !== "OPEN") return;
  const o = d.order;
  const done = await db.$transaction(async (tx) => {
    const res = await tx.dispute.updateMany({ where: { id, status: "OPEN" }, data: { status: "RESOLVED", outcome, resolution, resolvedById: me.id, resolvedAt: new Date() } });
    if (res.count !== 1) return false;
    const note = `Problem decided by Dura: ${outcome === "REFUND_BUYER" ? "buyer refunded" : "released to supplier"}. ${resolution}`;
    if (outcome === "REFUND_BUYER" && o.status !== "CANCELLED") await applyStatus(tx, o, "CANCELLED", { userId: me.id, note });
    else if (outcome === "RELEASE_SUPPLIER" && (o.status === "SHIPPED" || o.status === "DELIVERED")) await applyStatus(tx, o, "COMPLETED", { userId: me.id, note });
    else await tx.orderEvent.create({ data: { orderId: o.id, status: o.status, note, byUserId: me.id } });
    return true;
  });
  if (!done) return;
  const owed = outcome === "REFUND_BUYER" && o.paymentStatus === "PAID" ? ` The supplier must refund ${formatMoney(o.totalCents, o.currency)}.` : "";
  const verdict = outcome === "REFUND_BUYER" ? "decided in the buyer's favour" : "decided in the supplier's favour";
  await notify(o.buyerId, `Problem on ${o.number} decided`, `It was ${verdict}.${owed} ${resolution}`, `/orders/${o.id}`, { alert: true });
  await notify(o.sellerId, `Problem on ${o.number} decided`, `It was ${verdict}.${owed} ${resolution}`, `/sell/orders/${o.id}`, { alert: true });
  await audit(me.id, "admin.dispute_resolve", o.number, { outcome });
  revalidatePath("/", "layout");
}

export async function setProductModeration(form: FormData): Promise<void> {
  const me = await admin();
  const id = str(form, "id", 40);
  const op = str(form, "op", 20);
  const p = await db.product.findUnique({ where: { id } });
  if (!p) return;
  if (op === "suspend") {
    await db.product.update({ where: { id }, data: { status: "SUSPENDED", featured: false } });
    await notify(p.sellerId, "A product was suspended", `"${p.title}" was hidden by the Dura team. Reply in messages if you want it reviewed.`, `/sell/products/${id}`);
  } else if (op === "restore") {
    await db.product.update({ where: { id }, data: { status: "DRAFT" } });
    await notify(p.sellerId, "Product restored", `"${p.title}" can be published again.`, `/sell/products/${id}`);
  } else if (op === "feature" || op === "unfeature") {
    await db.product.update({ where: { id }, data: { featured: op === "feature" } });
  } else return;
  await audit(me.id, `admin.product_${op}`, id);
  revalidatePath("/", "layout");
}

export async function setReviewHidden(form: FormData): Promise<void> {
  const me = await admin();
  const id = str(form, "id", 40);
  const hidden = form.get("hidden") === "1";
  const r = await db.review.update({ where: { id }, data: { hidden } });
  const agg = await db.review.aggregate({ where: { productId: r.productId, hidden: false }, _avg: { rating: true }, _count: true });
  await db.product.update({ where: { id: r.productId }, data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count } });
  await audit(me.id, hidden ? "admin.review_hide" : "admin.review_show", id);
  revalidatePath("/admin/reviews");
}

export async function saveCategory(form: FormData): Promise<void> {
  const me = await admin();
  const id = Number(str(form, "id", 10)) || null;
  const name = str(form, "name", 80);
  const parentId = Number(str(form, "parentId", 10)) || null;
  if (name.length < 2) return;
  if (id) {
    await db.category.update({ where: { id }, data: { name } });
  } else {
    let slug = slugify(name) || "category";
    if (await db.category.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;
    const max = await db.category.aggregate({ where: { parentId }, _max: { sortOrder: true } });
    await db.category.create({ data: { name, slug, parentId, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  }
  await audit(me.id, id ? "admin.category_rename" : "admin.category_add", name);
  revalidatePath("/", "layout");
}

export async function toggleCategory(form: FormData): Promise<void> {
  const me = await admin();
  const id = Number(str(form, "id", 10));
  const c = await db.category.findUnique({ where: { id } });
  if (!c) return;
  await db.category.update({ where: { id }, data: { active: !c.active } });
  await audit(me.id, "admin.category_toggle", c.name, { active: !c.active });
  revalidatePath("/", "layout");
}
