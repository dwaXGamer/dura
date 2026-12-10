import "server-only";
import { after } from "next/server";
import { db } from "./db";
import { siteUrl } from "./env";
import { flushOutbox, phoneChannel, queueMessage } from "./messaging";

/**
 * In-app notification. With alert: true it also goes out by SMS or WhatsApp and email,
 * for things people must not miss (new order, delivery fee to approve, goods on the way, disputes).
 */
export async function notify(userId: string, title: string, body: string, href?: string, opts: { alert?: boolean } = {}): Promise<void> {
  await db.notification.create({ data: { userId, title: title.slice(0, 160), body: body.slice(0, 500), href } });
  if (!opts.alert) return;
  const u = await db.user.findUnique({ where: { id: userId }, select: { phone: true, email: true, alertsPhone: true, alertsEmail: true, status: true } });
  if (!u || u.status !== "ACTIVE") return;
  const link = href ? `${siteUrl()}${href}` : siteUrl();
  const ids: string[] = [];
  if (u.alertsPhone && u.phone) ids.push(await queueMessage({ userId, channel: phoneChannel(), to: u.phone, body: `Dura: ${title}. ${body} ${link}`.slice(0, 600) }));
  if (u.alertsEmail) ids.push(await queueMessage({ userId, channel: "EMAIL", to: u.email, subject: title, body: `${body}\n\nOpen it here: ${link}\n\nDura Zimbabwe` }));
  sendSoon(ids);
}

/** Sends after the response is streamed, so a slow provider never slows the page. */
export function sendSoon(ids: string[]): void {
  if (ids.length === 0) return;
  try {
    after(() => flushOutbox(ids));
  } catch {
    void flushOutbox(ids).catch(() => undefined);
  }
}

export async function tellAdminsAboutShop(businessName: string, name: string): Promise<void> {
  const admins = await db.user.findMany({ where: { role: "ADMIN", status: "ACTIVE" }, select: { id: true } });
  await Promise.all(admins.map((a) => notify(a.id, "New shop waiting", `${businessName} (${name}) asked to sell on Dura.`, "/admin/users?shop=PENDING")));
}
