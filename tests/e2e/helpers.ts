import { PrismaClient } from "@prisma/client";
import { expect, type Page } from "@playwright/test";
import { TEST_DB } from "../../playwright.config";

export const PW = "a long and happy harvest";
export const db = new PrismaClient({ datasources: { db: { url: TEST_DB } } });

export async function signIn(page: Page, email: string, password = PW) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

export async function registerMember(page: Page, who: { name: string; email: string; phone: string; business?: string; province?: string }) {
  await page.context().clearCookies();
  await page.goto("/register");
  await page.getByLabel("Full name").fill(who.name);
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Phone (WhatsApp)").fill(who.phone);
  if (who.business) {
    await page.getByLabel(/I also want to sell/).check();
    await page.getByLabel("Farm or business name").fill(who.business);
  }
  if (who.province) await page.getByLabel(/^Province/).selectOption(who.province);
  await page.getByLabel("Password").fill(PW);
  await page.getByLabel(/describe products honestly/).check();
  await page.getByRole("button", { name: who.business ? "Create account and shop" : "Create account" }).click();
  await expect(page).toHaveURL(who.business ? /\/sell$/ : /\/me$/);
}

/** Latest message the app "sent" to this address (outbox, log-only mode in tests). */
export async function lastMessageTo(to: string): Promise<string> {
  const row = await db.outbox.findFirst({ where: { to }, orderBy: { createdAt: "desc" } });
  return row?.body ?? "";
}
