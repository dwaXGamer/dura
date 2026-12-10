"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { LIVE } from "@/lib/catalog";
import { int, type FormState } from "@/lib/form";

export async function addToCart(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) return { ok: false, message: "signin" };
  if (user.role === "ADMIN") return { ok: false, message: "Admin accounts cannot place orders." };
  const productId = String(form.get("productId") || "").slice(0, 40);
  const qty = int(form, "quantity") ?? 1;
  const p = await db.product.findFirst({ where: { id: productId, ...LIVE }, select: { stock: true, minQuantity: true, unit: true, sellerId: true } });
  if (!p) return { ok: false, message: "This product is no longer available." };
  if (p.sellerId === user.id) return { ok: false, message: "This is your own product." };
  const existing = await db.cartItem.findUnique({ where: { userId_productId: { userId: user.id, productId } } });
  const total = (existing?.quantity ?? 0) + qty;
  if (qty < 1) return { ok: false, message: "Choose a quantity." };
  if (total < p.minQuantity) return { ok: false, message: `The minimum order is ${p.minQuantity} ${p.unit}.` };
  if (total > p.stock) return { ok: false, message: p.stock > 0 ? `Only ${p.stock} ${p.unit} left.` : "This product is sold out." };
  await db.cartItem.upsert({
    where: { userId_productId: { userId: user.id, productId } },
    create: { userId: user.id, productId, quantity: qty },
    update: { quantity: total },
  });
  revalidatePath("/", "layout");
  return { ok: true, message: "Added to your cart." };
}

export async function setCartQty(form: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) return;
  const productId = String(form.get("productId") || "").slice(0, 40);
  const qty = int(form, "quantity");
  if (qty === null) return;
  if (qty <= 0) {
    await db.cartItem.deleteMany({ where: { userId: user.id, productId } });
  } else {
    const p = await db.product.findUnique({ where: { id: productId }, select: { stock: true } });
    if (!p) return;
    await db.cartItem.updateMany({ where: { userId: user.id, productId }, data: { quantity: Math.min(qty, Math.max(p.stock, 1)) } });
  }
  revalidatePath("/cart");
}

export async function removeFromCart(form: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) return;
  await db.cartItem.deleteMany({ where: { userId: user.id, productId: String(form.get("productId") || "").slice(0, 40) } });
  revalidatePath("/cart");
}
