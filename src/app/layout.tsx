import type { Metadata, Viewport } from "next";
import { Figtree, Fraunces } from "next/font/google";
import { headers } from "next/headers";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SITE } from "@/lib/site";
import "./globals.css";

const head = Fraunces({ subsets: ["latin"], weight: ["500", "600", "700"], style: ["normal", "italic"], variable: "--font-head-face", display: "swap" });
const body = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-body", display: "swap" });

const base = (process.env.SITE_URL || "http://localhost:3300").replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(base),
  title: { default: `${SITE.long} | ${SITE.tagline}`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: { type: "website", siteName: SITE.long, locale: "en_ZW", images: [{ url: "/brand/hero0.webp", width: 1920, height: 1280, alt: SITE.long }] },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#2f5d34", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Reading the nonce makes every page render per request, which the CSP nonce needs.
  await headers();
  return (
    <html lang="en-ZW" className={`${head.variable} ${body.variable}`}>
      <body>
        <Header />
        <main id="main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
