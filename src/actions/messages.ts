"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { hit } from "@/lib/ratelimit";
import { notify } from "@/lib/notify";
import { str, type FormState } from "@/lib/form";

export async function sendMessage(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const toId = str(form, "toId", 40);
  const body = str(form, "body", 2000);
  const orderId = str(form, "orderId", 40) || null;
  if (!body) return { ok: false, message: "" };
  if (toId === user.id) return { ok: false, message: "You cannot message yourself." };
  const to = await db.user.findUnique({ where: { id: toId }, select: { id: true, status: true } });
  if (!to || to.status === "SUSPENDED") return { ok: false, message: "This member cannot receive messages." };
  if (!(await hit(`msg:${user.id}`, 60, 600))) return { ok: false, message: "You are sending messages very fast. Wait a few minutes." };
  if (orderId) {
    const ok = await db.order.count({ where: { id: orderId, OR: [{ buyerId: user.id, sellerId: toId }, { sellerId: user.id, buyerId: toId }] } });
    if (!ok) return { ok: false, message: "That order is not between you two." };
  }
  // Notify only when this starts a new burst, so a chat does not flood the bell.
  const recent = await db.message.count({ where: { fromId: user.id, toId, createdAt: { gte: new Date(Date.now() - 30 * 60_000) } } });
  await db.message.create({ data: { fromId: user.id, toId, body, orderId } });
  if (recent === 0) await notify(toId, `New message from ${user.businessName || user.name}`, body.slice(0, 140), `/messages/${user.id}`);
  revalidatePath(`/messages/${toId}`);
  return { ok: true, message: "" };
}
