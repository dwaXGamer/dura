"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession, homeFor } from "@/lib/auth";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/password";
import { hit, clearLimit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/request";
import { audit } from "@/lib/audit";
import { notify, sendSoon, tellAdminsAboutShop } from "@/lib/notify";
import { checkCode, createCode, CODE_MINUTES } from "@/lib/codes";
import { channelReady, phoneChannel, queueMessage } from "@/lib/messaging";
import { randomToken } from "@/lib/crypto";
import { isEmail, normalisePhone, str, type FormState } from "@/lib/form";
import { safeNext } from "@/lib/text";
import { isProvince } from "@/lib/zw";

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const email = str(form, "email", 200).toLowerCase();
  const password = str(form, "password", 200);
  const next = safeNext(form.get("next"), "");
  const ip = await clientIp();

  if (!(await hit(`login:ip:${ip}`, 30, 900)) || !(await hit(`login:email:${email}`, 8, 900))) {
    return { ok: false, message: "Too many tries. Wait 15 minutes and try again, or reset your password." };
  }
  const user = await db.user.findUnique({ where: { email }, select: { id: true, passwordHash: true, role: true, status: true, shopStatus: true } });
  const ok = await verifyPassword(user?.passwordHash ?? null, password);
  if (!user || !ok) return { ok: false, message: "That email and password do not match.", fields: { email } };
  if (user.status === "SUSPENDED") return { ok: false, message: "This account is suspended. Contact support if you think this is a mistake." };

  await clearLimit(`login:email:${email}`);
  await createSession(user.id, user.role);
  await audit(user.id, "auth.login");
  redirect(next || homeFor(user));
}

export async function register(_prev: FormState, form: FormData): Promise<FormState> {
  const sell = form.get("sell") === "on";
  const name = str(form, "name", 120);
  const email = str(form, "email", 200).toLowerCase();
  const phoneRaw = str(form, "phone", 30);
  const password = str(form, "password", 200);
  const businessName = str(form, "businessName", 160);
  const province = str(form, "province", 60);
  const district = str(form, "district", 80);
  const fields = { sell: sell ? "on" : "", name, email, phone: phoneRaw, businessName, province, district };

  if (!(await hit(`register:ip:${await clientIp()}`, 10, 3600))) return { ok: false, message: "Too many sign ups from this network. Try again later.", fields };
  if (name.length < 2) return { ok: false, message: "Enter your full name.", fields };
  if (!isEmail(email)) return { ok: false, message: "Enter a valid email address.", fields };
  const phone = normalisePhone(phoneRaw);
  if (!phone) return { ok: false, message: "Enter a valid phone number, for example 077 123 4567.", fields };
  const pwErr = passwordProblem(password);
  if (pwErr) return { ok: false, message: pwErr, fields };
  if (province && !isProvince(province)) return { ok: false, message: "Choose a province from the list.", fields };
  if (sell) {
    if (businessName.length < 2) return { ok: false, message: "Enter your farm or business name.", fields };
    if (!province) return { ok: false, message: "Choose the province you sell from.", fields };
  }
  if (form.get("terms") !== "on") return { ok: false, message: "Please accept the marketplace rules to continue.", fields };

  if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
    return { ok: false, message: "There is already an account with that email. Sign in instead, or reset your password.", fields };
  }

  const user = await db.user.create({
    data: {
      name, email, phone, passwordHash: await hashPassword(password),
      businessName: businessName || null, province: province || null, district: district || null,
      ...(sell ? { shopStatus: "PENDING" as const, shopAppliedAt: new Date() } : {}),
    },
  });
  await audit(user.id, "auth.register", sell ? "with shop" : undefined);
  if (sell) {
    await tellAdminsAboutShop(businessName, name);
    await notify(user.id, "Welcome to Dura", "Your shop is waiting for approval. You can add products now; buyers will see them once an admin approves your shop. You can also buy on Dura with the same account.", "/sell/products/new");
  } else {
    await notify(user.id, "Welcome to Dura", "Browse the market and buy straight from farmers and suppliers. Want to sell too? Open a shop any time from the Sell page.", "/market");
  }
  await createSession(user.id, user.role);
  redirect(sell ? "/sell" : safeNext(form.get("next"), "/me"));
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/");
}

/**
 * Step 1 of a password reset: send a six digit code to the account's phone and email.
 * Always moves on to the code page, whether or not the account exists, so this cannot be used
 * to find out who has an account.
 */
export async function requestReset(_prev: FormState, form: FormData): Promise<FormState> {
  const raw = str(form, "who", 200);
  const ip = await clientIp();
  if (!(await hit(`reset:ip:${ip}`, 10, 3600)) || !(await hit(`reset:who:${raw.toLowerCase()}`, 3, 3600))) {
    return { ok: false, message: "Too many reset requests. Wait an hour and try again.", fields: { who: raw } };
  }
  const phone = normalisePhone(raw);
  const user = isEmail(raw.toLowerCase())
    ? await db.user.findUnique({ where: { email: raw.toLowerCase() }, select: { id: true, email: true, phone: true, status: true } })
    : phone ? await db.user.findFirst({ where: { phone }, orderBy: { createdAt: "asc" }, select: { id: true, email: true, phone: true, status: true } }) : null;
  if (!user && !phone && !isEmail(raw.toLowerCase())) return { ok: false, message: "Enter the email or phone number on your account.", fields: { who: raw } };

  let ticket = randomToken(18);
  if (user && user.status === "ACTIVE") {
    const c = await createCode(user.id, "RESET");
    ticket = c.ticket;
    const text = `Your Dura reset code is ${c.code}. It works for ${CODE_MINUTES} minutes. If you did not ask for it, ignore this message.`;
    const ids: string[] = [];
    if (channelReady(phoneChannel())) ids.push(await queueMessage({ userId: user.id, channel: phoneChannel(), to: user.phone, body: text }));
    if (channelReady("EMAIL")) ids.push(await queueMessage({ userId: user.id, channel: "EMAIL", to: user.email, subject: "Your Dura reset code", body: text }));
    sendSoon(ids);
    await audit(user.id, "auth.reset_request");
  }
  redirect(`/reset?t=${ticket}`);
}

/** Step 2: check the code and set the new password. Signs out every other device. */
export async function resetPassword(_prev: FormState, form: FormData): Promise<FormState> {
  const ticket = str(form, "t", 64);
  const code = str(form, "code", 10).replace(/\s/g, "");
  const password = str(form, "password", 200);
  if (!(await hit(`reset:check:${await clientIp()}`, 30, 3600))) return { ok: false, message: "Too many tries. Wait an hour." };
  const pwErr = passwordProblem(password);
  if (pwErr) return { ok: false, message: pwErr };
  const res = await checkCode(ticket, code, "RESET");
  if (!res.ok) return { ok: false, message: res.message };
  const user = await db.user.update({ where: { id: res.userId }, data: { passwordHash: await hashPassword(password) }, select: { id: true, email: true, role: true, shopStatus: true } });
  await db.session.deleteMany({ where: { userId: user.id } });
  await clearLimit(`login:email:${user.email}`);
  await audit(user.id, "auth.reset_done");
  await notify(user.id, "Password changed", "Your password was reset with a code. If this was not you, reset it again and contact support.", "/account");
  await createSession(user.id, user.role);
  redirect(homeFor(user));
}
