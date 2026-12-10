import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { clientIp } from "./request";

export async function audit(userId: string | null, action: string, target?: string, detail?: Prisma.InputJsonValue): Promise<void> {
  await db.auditLog.create({ data: { userId, action, target: target?.slice(0, 200), detail, ip: await clientIp() } });
}
