import "server-only";
import { db } from "./db";

/** Latest message per conversation partner, newest first. */
export async function conversations(userId: string) {
  const rows = await db.$queryRaw<{ other: string; body: string; createdAt: Date; fromId: string; unread: bigint }[]>`
    SELECT DISTINCT ON (other) other, body, "createdAt", "fromId",
      (SELECT COUNT(*) FROM "Message" u WHERE u."toId" = ${userId} AND u."fromId" = other AND u."readAt" IS NULL) AS unread
    FROM (
      SELECT CASE WHEN "fromId" = ${userId} THEN "toId" ELSE "fromId" END AS other, body, "createdAt", "fromId"
      FROM "Message" WHERE "fromId" = ${userId} OR "toId" = ${userId}
    ) m
    ORDER BY other, "createdAt" DESC`;
  const users = await db.user.findMany({ where: { id: { in: rows.map((r) => r.other) } }, select: { id: true, name: true, businessName: true, avatarUrl: true, role: true } });
  return rows
    .map((r) => ({ ...r, unread: Number(r.unread), user: users.find((u) => u.id === r.other) }))
    .filter((r) => r.user)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}
