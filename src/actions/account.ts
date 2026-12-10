"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { destroyOtherSessions, hasShop, requireShop, requireUser } from "@/lib/auth";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/password";
import { audit } from "@/lib/audit";
import { hit } from "@/lib/ratelimit";
import { imageFiles, saveImage } from "@/lib/storage";
import { checkCode, createCode, CODE_MINUTES } from "@/lib/codes";
import { phoneChannel, queueMessage } from "@/lib/messaging";
import { notify, sendSoon, tellAdminsAboutShop } from "@/lib/notify";
import { normalisePhone, str, type FormState } from "@/lib/form";
import { isProvince } from "@/lib/zw";

export async function saveProfile(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = str(form, "name", 120);
  const phone = normalisePhone(str(form, "phone", 30));
  const province = str(form, "province", 60);
  const district = str(form, "district", 80);
  if (name.length < 2) return { ok: false, message: "Enter your name." };
  if (!phone) return { ok: false, message: "Enter a valid phone number." };
  if (province && !isProvince(province)) return { ok: false, message: "Choose a province from the list." };

  let avatarUrl: string | undefined;
  const [file] = imageFiles(form, "avatar");
  if (file) {
    if (!(await hit(`upload:${user.id}`, 60, 3600))) return { ok: false, message: "Too many uploads. Try later." };
    try { avatarUrl = await saveImage(file, "avatars"); } catch (e) { return { ok: false, message: e instanceof Error ? e.message : "Upload failed." }; }
  }
  const before = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { phone: true } });
  await db.user.update({
    where: { id: user.id },
    data: {
      name, phone, province: province || null, district: district || null,
      alertsPhone: form.get("alertsPhone") === "on", alertsEmail: form.get("alertsEmail") === "on",
      ...(before.phone !== phone ? { phoneVerifiedAt: null } : {}),
      ...(avatarUrl ? { avatarUrl } : {}),
    },
  });
  revalidatePath("/", "layout");
  return { ok: true, message: before.phone !== phone ? "Saved. Verify your new number so alerts and reset codes reach you." : "Saved." };
}

/** Shop settings: name, story, how buyers get their goods, and where to pay. */
export async function saveShop(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireShop();
  const businessName = str(form, "businessName", 160);
  const bio = str(form, "bio", 1000);
  const offersDelivery = form.get("offersDelivery") === "on";
  const offersCollection = form.get("offersCollection") === "on";
  const deliveryNote = str(form, "deliveryNote", 300);
  const payEcocash = str(form, "payEcocash", 120);
  const payBank = str(form, "payBank", 500);
  if (businessName.length < 2) return { ok: false, message: "Enter your farm or business name." };
  if (!offersDelivery && !offersCollection) return { ok: false, message: "Offer delivery, collection, or both, so buyers can get their goods." };
  await db.user.update({
    where: { id: user.id },
    data: { businessName, bio: bio || null, offersDelivery, offersCollection, deliveryNote: deliveryNote || null, payEcocash: payEcocash || null, payBank: payBank || null },
  });
  revalidatePath("/", "layout");
  return { ok: true, message: "Shop settings saved." };
}

/** Any member can open a shop. It waits for an admin like a new sign up does. */
export async function openShop(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser("/sell/join");
  if (user.role === "ADMIN") return { ok: false, message: "Admin accounts cannot sell. Use a separate member account." };
  if (hasShop(user)) redirect("/sell");
  const businessName = str(form, "businessName", 160);
  const province = str(form, "province", 60);
  const district = str(form, "district", 80);
  const fields = { businessName, province, district };
  if (businessName.length < 2) return { ok: false, message: "Enter your farm or business name.", fields };
  if (!isProvince(province)) return { ok: false, message: "Choose the province you sell from.", fields };
  if (form.get("terms") !== "on") return { ok: false, message: "Please accept the seller rules to continue.", fields };
  await db.user.update({ where: { id: user.id }, data: { businessName, province, district: district || null, shopStatus: "PENDING", shopAppliedAt: new Date() } });
  await audit(user.id, "shop.apply", businessName);
  await tellAdminsAboutShop(businessName, user.name);
  await notify(user.id, "Your shop is waiting for approval", "Add your products now. Buyers will see them once an admin approves your shop, usually within a day.", "/sell/products/new");
  revalidatePath("/", "layout");
  redirect("/sell");
}

export async function sendPhoneCode(_prev: FormState): Promise<FormState> {
  const user = await requireUser();
  if (!(await hit(`phonecode:${user.id}`, 4, 3600))) return { ok: false, message: "Too many codes sent. Wait an hour." };
  const u = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { phone: true } });
  const { ticket, code } = await createCode(user.id, "PHONE");
  sendSoon([await queueMessage({ userId: user.id, channel: phoneChannel(), to: u.phone, body: `Your Dura code is ${code}. It works for ${CODE_MINUTES} minutes.` })]);
  return { ok: true, message: `We sent a code to ${u.phone}.`, fields: { ticket } };
}

export async function verifyPhone(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const ticket = str(form, "ticket", 64);
  const code = str(form, "code", 10).replace(/\s/g, "");
  const res = await checkCode(ticket, code, "PHONE");
  if (!res.ok) return { ok: false, message: res.message, fields: { ticket } };
  if (res.userId !== user.id) return { ok: false, message: "That code belongs to another account." };
  await db.user.update({ where: { id: user.id }, data: { phoneVerifiedAt: new Date() } });
  await audit(user.id, "auth.phone_verified");
  revalidatePath("/account");
  return { ok: true, message: "Phone number verified." };
}

export async function changePassword(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!(await hit(`pw:${user.id}`, 10, 3600))) return { ok: false, message: "Too many tries. Wait an hour." };
  const current = str(form, "current", 200);
  const next = str(form, "next", 200);
  const row = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await verifyPassword(row?.passwordHash ?? null, current))) return { ok: false, message: "Your current password is not right." };
  const problem = passwordProblem(next);
  if (problem) return { ok: false, message: problem };
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } });
  await destroyOtherSessions(user.id);
  await audit(user.id, "auth.password_change");
  return { ok: true, message: "Password changed. Other devices were signed out." };
}

export async function markAllRead(): Promise<void> {
  const user = await requireUser();
  await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/", "layout");
}
