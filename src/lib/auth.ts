import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role, User } from "@prisma/client";
import { db } from "./db";
import { secureCookies } from "./env";
import { randomToken, sha256 } from "./crypto";
import { clientIp, userAgent } from "./request";

const ABSOLUTE_MS = 30 * 24 * 3600 * 1000; // signed out after 30 days no matter what
const IDLE_MS = 7 * 24 * 3600 * 1000; // or after a week without use
const ADMIN_ABSOLUTE_MS = 7 * 24 * 3600 * 1000;
const ADMIN_IDLE_MS = 12 * 3600 * 1000;
const TOUCH_MS = 5 * 60 * 1000;

export const SESSION_COOKIE = () => (secureCookies() ? "__Host-efarm_session" : "efarm_session");

export type SessionUser = Pick<User, "id" | "name" | "email" | "role" | "status" | "shopStatus" | "businessName" | "avatarUrl" | "province">;

export async function createSession(userId: string, role: Role): Promise<void> {
  const token = randomToken();
  const life = role === "ADMIN" ? ADMIN_ABSOLUTE_MS : ABSOLUTE_MS;
  await db.session.create({
    data: { id: sha256(token), userId, expiresAt: new Date(Date.now() + life), ip: await clientIp(), userAgent: await userAgent() },
  });
  (await cookies()).set(SESSION_COOKIE(), token, { httpOnly: true, secure: secureCookies(), sameSite: "lax", path: "/", maxAge: life / 1000 });
}

/** The signed-in user, or null. Cached per request. */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE())?.value;
  if (!token || token.length > 100) return null;
  const id = sha256(token);
  const s = await db.session.findUnique({
    where: { id },
    include: { user: { select: { id: true, name: true, email: true, role: true, status: true, shopStatus: true, businessName: true, avatarUrl: true, province: true } } },
  });
  if (!s) return null;
  const now = Date.now();
  const idle = s.user.role === "ADMIN" ? ADMIN_IDLE_MS : IDLE_MS;
  if (s.expiresAt.getTime() < now || s.lastSeenAt.getTime() + idle < now || s.user.status === "SUSPENDED") {
    await db.session.delete({ where: { id } }).catch(() => undefined);
    return null;
  }
  if (now - s.lastSeenAt.getTime() > TOUCH_MS) {
    await db.session.update({ where: { id }, data: { lastSeenAt: new Date(now) } }).catch(() => undefined);
  }
  return s.user;
});

/** Use at the top of every protected page AND every server action. */
export async function requireUser(next?: string): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return u;
}

export async function requireAdmin(next?: string): Promise<SessionUser> {
  const u = await requireUser(next);
  if (u.role !== "ADMIN") redirect(homeFor(u));
  return u;
}

/** A member who has opened a shop (approved or still waiting). Others are sent to open one. */
export async function requireShop(next?: string): Promise<SessionUser> {
  const u = await requireUser(next);
  if (!hasShop(u)) redirect("/sell/join");
  return u;
}

export function hasShop(u: Pick<SessionUser, "shopStatus" | "role">): boolean {
  return u.role !== "ADMIN" && (u.shopStatus === "ACTIVE" || u.shopStatus === "PENDING" || u.shopStatus === "SUSPENDED");
}

/** Admins cannot buy, so their view of the market stays neutral. */
export function canBuy(u: Pick<SessionUser, "role">): boolean {
  return u.role !== "ADMIN";
}

export function homeFor(u: Pick<SessionUser, "role" | "shopStatus">): string {
  return u.role === "ADMIN" ? "/admin" : hasShop(u) ? "/sell" : "/me";
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE())?.value;
  if (token) await db.session.deleteMany({ where: { id: sha256(token) } });
  jar.delete(SESSION_COOKIE());
}

export async function destroyOtherSessions(userId: string): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE())?.value;
  await db.session.deleteMany({ where: { userId, NOT: token ? { id: sha256(token) } : undefined } });
}

/** Anyone who can shop: every member, not admins. */
export async function requireBuyer(next?: string): Promise<SessionUser> {
  const u = await requireUser(next);
  if (!canBuy(u)) redirect("/admin");
  return u;
}
