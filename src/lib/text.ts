import { ORDER_PREFIX } from "./site";
export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase() || "?";
}

export function timeAgo(d: Date, now = new Date()): string {
  const s = Math.max(0, Math.round((now.getTime() - d.getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24);
  if (days < 7) return `${days} d ago`;
  return formatDate(d);
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Harare" });
}

export function formatDateTime(d: Date): string {
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Harare" });
}

/** Order numbers like DU-7K3M9Q. No 0/O/1/I so they read well over the phone. Orders placed before the rename keep EF-. */
export function orderNumber(rand: () => number = Math.random): string {
  const abc = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let out = `${ORDER_PREFIX}-`;
  for (let i = 0; i < 6; i++) out += abc[Math.floor(rand() * abc.length)];
  return out;
}

/** Only allow same-site relative redirects. */
export function safeNext(v: unknown, fallback = "/"): string {
  if (typeof v !== "string" || !v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return fallback;
  return v.slice(0, 300);
}
