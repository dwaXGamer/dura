import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/admin", "/sell", "/cart", "/checkout", "/orders", "/messages", "/notifications", "/account"];
const OPEN = ["/sell/join"];

/**
 * Runs before every page. Builds a per-request CSP nonce (Next.js tags its own scripts with it)
 * and sends signed-out visitors to sign in before any protected code runs.
 * Real access checks still happen in every page and server action (requireUser).
 */
export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== "production";
  const https = (process.env.SITE_URL || "").startsWith("https://");
  const blobHost = "https://*.public.blob.vercel-storage.com";

  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self'${dev ? " 'unsafe-inline'" : ` 'nonce-${nonce}'`}`,
    `img-src 'self' blob: data: ${blobHost}`,
    `font-src 'self'`,
    `connect-src 'self'${dev ? " ws:" : ""}`,
    `object-src 'none'`,
    `base-uri 'none'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    `frame-src 'none'`,
    `worker-src 'self'`,
    `manifest-src 'self'`,
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  const path = request.nextUrl.pathname;
  const isPrivate = PROTECTED.some((p) => path === p || path.startsWith(p + "/")) && !OPEN.includes(path);

  if (isPrivate) {
    const has = request.cookies.has("__Host-efarm_session") || request.cookies.has("efarm_session");
    if (!has) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
      return NextResponse.redirect(url);
    }
  }

  const reqHeaders = new Headers(request.headers);
  reqHeaders.set("x-nonce", nonce);
  reqHeaders.set("Content-Security-Policy", csp);

  const res = NextResponse.next({ request: { headers: reqHeaders } });
  res.headers.set("Content-Security-Policy", csp);
  if (isPrivate) {
    res.headers.set("Cache-Control", "private, no-store");
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return res;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|icon.svg|brand/|media/|robots.txt|sitemap.xml).*)",
      missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }],
    },
  ],
};
