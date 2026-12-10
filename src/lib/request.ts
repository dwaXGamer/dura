import "server-only";
import { headers } from "next/headers";

/** Client IP as Vercel reports it. Only used for rate limits and the audit log. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (h.get("x-real-ip") || fwd || "unknown").slice(0, 64);
}

export async function userAgent(): Promise<string> {
  return ((await headers()).get("user-agent") || "").slice(0, 300);
}
