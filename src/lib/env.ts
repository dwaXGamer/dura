import "server-only";

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return v;
}

export function appSecret(): Buffer {
  const raw = Buffer.from(required("APP_SECRET"), "base64");
  if (raw.length < 32) throw new Error("APP_SECRET must be at least 32 bytes, base64 encoded.");
  return raw.subarray(0, 32);
}

export function siteUrl(): string {
  return (process.env.SITE_URL || "http://localhost:3300").replace(/\/+$/, "");
}

/** True when cookies must be Secure. Local http runs keep working; anything else is https. */
export function secureCookies(): boolean {
  return siteUrl().startsWith("https://");
}
