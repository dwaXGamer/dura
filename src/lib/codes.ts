import "server-only";
import { randomInt } from "node:crypto";
import type { CodePurpose } from "@prisma/client";
import { db } from "./db";
import { appSecret } from "./env";
import { hmac, randomToken, safeEqual } from "./crypto";

/** Six digit one-time codes. Only an HMAC of the code is stored. */
export const CODE_MINUTES = 15;
const MAX_TRIES = 5;

const hashCode = (ticket: string, code: string) => hmac(appSecret(), `${ticket}:${code}`);

export async function createCode(userId: string, purpose: CodePurpose): Promise<{ ticket: string; code: string }> {
  // One live code per person and purpose
  await db.verificationCode.deleteMany({ where: { userId, purpose } });
  const ticket = randomToken(18);
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.verificationCode.create({ data: { id: ticket, userId, purpose, codeHash: hashCode(ticket, code), expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000) } });
  return { ticket, code };
}

/** Returns the user id when the code is right. Wrong codes count; after 5 the ticket is dead. */
export async function checkCode(ticket: string, code: string, purpose: CodePurpose): Promise<{ ok: true; userId: string } | { ok: false; message: string }> {
  const row = await db.verificationCode.findUnique({ where: { id: ticket.slice(0, 64) } });
  if (!row || row.purpose !== purpose || row.usedAt || row.expiresAt < new Date() || row.attempts >= MAX_TRIES) {
    return { ok: false, message: "This code has expired. Ask for a new one." };
  }
  if (!/^\d{6}$/.test(code) || !safeEqual(row.codeHash, hashCode(row.id, code))) {
    await db.verificationCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    return { ok: false, message: row.attempts + 1 >= MAX_TRIES ? "Too many wrong codes. Ask for a new one." : "That code is not right. Check the message and try again." };
  }
  const used = await db.verificationCode.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  if (used.count !== 1) return { ok: false, message: "This code was already used." };
  return { ok: true, userId: row.userId };
}
