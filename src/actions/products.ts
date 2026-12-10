"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireShop } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { hit } from "@/lib/ratelimit";
import { imageFiles, saveImage } from "@/lib/storage";
import { int, str, type FormState } from "@/lib/form";
import { isCurrency, parseMoney } from "@/lib/money";
import { checkTiers, MAX_TIERS, type Tier } from "@/lib/pricing";
import { isProvince } from "@/lib/zw";

const MAX_IMAGES = 6;

export async function saveProduct(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireShop();
  const id = str(form, "id", 40);
  const fields = {
    title: str(form, "title", 140), description: str(form, "description", 4000), categoryId: str(form, "categoryId", 10),
    subcategoryId: str(form, "subcategoryId", 10), price: str(form, "price", 20), unit: str(form, "unit", 30),
    minQuantity: str(form, "minQuantity", 9), stock: str(form, "stock", 9), province: str(form, "province", 60),
    district: str(form, "district", 80), harvestDate: str(form, "harvestDate", 10), currency: str(form, "currency", 5) || "USD",
  };
  const tierFields: Record<string, string> = {};
  for (let i = 0; i < MAX_TIERS; i++) {
    tierFields[`tierQty${i}`] = str(form, `tierQty${i}`, 9);
    tierFields[`tierPrice${i}`] = str(form, `tierPrice${i}`, 20);
  }
  const back = { ...fields, ...tierFields };
  const publish = form.get("intent") === "publish";

  if (fields.title.length < 3) return { ok: false, message: "Give the product a clear name.", fields: back };
  if (fields.description.length < 10) return { ok: false, message: "Describe the product in a sentence or two: quality, variety, size.", fields: back };
  const priceCents = parseMoney(fields.price);
  if (priceCents === null || priceCents <= 0) return { ok: false, message: "Enter a price like 12.50", fields: back };
  if (!fields.unit) return { ok: false, message: "Choose a unit.", fields: back };
  const minQuantity = int(form, "minQuantity") ?? 1;
  const stock = int(form, "stock");
  if (stock === null) return { ok: false, message: "Enter how many you have in stock (0 if none right now).", fields: back };
  if (minQuantity < 1) return { ok: false, message: "Minimum order must be at least 1.", fields: back };
  if (fields.province && !isProvince(fields.province)) return { ok: false, message: "Choose a province from the list.", fields: back };
  const currency = fields.currency;
  if (!isCurrency(currency)) return { ok: false, message: "Choose a currency.", fields: back };
  const tierInput: Tier[] = [];
  for (let i = 0; i < MAX_TIERS; i++) {
    const q = tierFields[`tierQty${i}`] ?? "";
    const pr = tierFields[`tierPrice${i}`] ?? "";
    if (!q && !pr) continue;
    const price = parseMoney(pr);
    if (!/^\d{1,9}$/.test(q) || price === null) return { ok: false, message: "Each bulk price needs a quantity and a price, like 50 and 0.40.", fields: back };
    tierInput.push({ minQuantity: Number(q), priceCents: price });
  }
  const tierCheck = checkTiers(priceCents, minQuantity, tierInput);
  if (!tierCheck.ok) return { ok: false, message: tierCheck.message, fields: back };

  const cat = await db.category.findFirst({ where: { id: Number(fields.categoryId) || -1, parentId: null, active: true } });
  if (!cat) return { ok: false, message: "Choose a category.", fields: back };
  let subcategoryId: number | null = null;
  if (fields.subcategoryId) {
    const sub = await db.category.findFirst({ where: { id: Number(fields.subcategoryId) || -1, parentId: cat.id } });
    if (!sub) return { ok: false, message: "That type does not belong to the chosen category.", fields: back };
    subcategoryId = sub.id;
  }
  const harvestDate = /^\d{4}-\d{2}-\d{2}$/.test(fields.harvestDate) ? new Date(fields.harvestDate + "T00:00:00Z") : null;

  const existing = id ? await db.product.findFirst({ where: { id, sellerId: user.id } }) : null;
  if (id && !existing) return { ok: false, message: "Product not found." };
  if (existing?.status === "SUSPENDED") return { ok: false, message: "An admin has suspended this product. Contact support to have it reviewed." };

  const remove = new Set(form.getAll("removeImage").map(String));
  let images = (existing?.images ?? []).filter((u) => !remove.has(u));
  const files = imageFiles(form, "images");
  if (images.length + files.length > MAX_IMAGES) return { ok: false, message: `Up to ${MAX_IMAGES} photos per product.`, fields: back };
  if (files.length && !(await hit(`upload:${user.id}`, 60, 3600))) return { ok: false, message: "Too many uploads in the last hour. Try again later.", fields: back };
  try {
    for (const f of files) images = [...images, await saveImage(f, "products")];
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Upload failed.", fields: back };
  }
  if (publish && images.length === 0) return { ok: false, message: "Add at least one photo before publishing. Buyers trust listings with real photos.", fields: back };

  const me = await db.user.findUnique({ where: { id: user.id }, select: { province: true, district: true } });
  const data = {
    title: fields.title, description: fields.description, categoryId: cat.id, subcategoryId, priceCents, currency, unit: fields.unit,
    minQuantity, stock, images, province: fields.province || me?.province || null, district: fields.district || me?.district || null,
    harvestDate, status: publish ? ("PUBLISHED" as const) : ("DRAFT" as const),
  };
  const tiers = { create: tierCheck.tiers.map((t) => ({ minQuantity: t.minQuantity, priceCents: t.priceCents })) };
  const saved = existing
    ? await db.product.update({ where: { id: existing.id }, data: { ...data, tiers: { deleteMany: {}, ...tiers } } })
    : await db.product.create({ data: { ...data, sellerId: user.id, tiers } });
  await audit(user.id, existing ? "product.update" : "product.create", saved.id, { status: saved.status });
  revalidatePath("/", "layout");
  redirect(`/sell/products?saved=${saved.status === "PUBLISHED" ? "live" : "draft"}`);
}

export async function setProductStatus(form: FormData): Promise<void> {
  const user = await requireShop();
  const id = str(form, "id", 40);
  const to = form.get("to") === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
  const p = await db.product.findFirst({ where: { id, sellerId: user.id, status: { not: "SUSPENDED" } } });
  if (!p || (to === "PUBLISHED" && p.images.length === 0)) return;
  await db.product.update({ where: { id }, data: { status: to } });
  revalidatePath("/", "layout");
}

export async function quickStock(form: FormData): Promise<void> {
  const user = await requireShop();
  const stock = int(form, "stock");
  if (stock === null) return;
  await db.product.updateMany({ where: { id: str(form, "id", 40), sellerId: user.id }, data: { stock } });
  revalidatePath("/sell/products");
}

export async function deleteProduct(form: FormData): Promise<void> {
  const user = await requireShop();
  const id = str(form, "id", 40);
  const p = await db.product.findFirst({ where: { id, sellerId: user.id }, include: { _count: { select: { orderItems: true } } } });
  if (!p) return;
  // Products that were ordered stay in the database so old orders keep working; they are just hidden.
  if (p._count.orderItems > 0) await db.product.update({ where: { id }, data: { status: "DRAFT", stock: 0 } });
  else await db.product.delete({ where: { id } });
  await audit(user.id, "product.delete", id);
  revalidatePath("/", "layout");
  redirect("/sell/products");
}

export async function replyToReview(form: FormData): Promise<void> {
  const user = await requireShop();
  const reply = str(form, "reply", 2000);
  const r = await db.review.findFirst({ where: { id: str(form, "id", 40), product: { sellerId: user.id } } });
  if (!r) return;
  await db.review.update({ where: { id: r.id }, data: { reply: reply || null, repliedAt: reply ? new Date() : null } });
  revalidatePath("/sell/reviews");
}
