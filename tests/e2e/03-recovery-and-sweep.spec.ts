import { expect, test } from "@playwright/test";
import { CRON_SECRET } from "../../playwright.config";
import { db, lastMessageTo, registerMember, signIn } from "./helpers";

const stamp = Date.now();

test("forgotten password is reset with a code sent by SMS", async ({ page }) => {
  const who = { name: "Reset Tester", email: `reset${stamp}@test.local`, phone: "0712345678" };
  await registerMember(page, who);
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await page.getByLabel("Email or phone number").fill("071 234 5678");
  await page.getByRole("button", { name: "Send me a code" }).click();
  await expect(page).toHaveURL(/\/reset\?t=/);

  await expect.poll(() => lastMessageTo("+263712345678")).toContain("reset code");
  const code = (await lastMessageTo("+263712345678")).match(/\b(\d{6})\b/)![1]!;
  await page.getByLabel("6 digit code").fill(code === "000000" ? "111111" : "000000");
  await page.getByLabel("New password").fill("copper kettles sing at dusk");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page.getByText("That code is not right")).toBeVisible();

  await page.getByLabel("6 digit code").fill(code);
  await page.getByLabel("New password").fill("copper kettles sing at dusk");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page).toHaveURL(/\/me$/);

  await signIn(page, who.email, "copper kettles sing at dusk");
  await expect(page).toHaveURL(/\/me$/);

  // Unknown accounts go to the same page, so nobody can find out who has an account.
  await page.context().clearCookies();
  await page.goto("/forgot");
  await page.getByLabel("Email or phone number").fill(`nobody${stamp}@test.local`);
  await page.getByRole("button", { name: "Send me a code" }).click();
  await expect(page).toHaveURL(/\/reset\?t=/);
});

test("unanswered orders are cancelled and restocked by the sweep", async ({ request }) => {
  const seller = await db.user.create({ data: { name: "Sweep Seller", email: `sweeps${stamp}@test.local`, phone: "+263770000001", passwordHash: "x", shopStatus: "ACTIVE", businessName: "Sweep Farm" } });
  const buyer = await db.user.create({ data: { name: "Sweep Buyer", email: `sweepb${stamp}@test.local`, phone: "+263770000002", passwordHash: "x" } });
  const cat = await db.category.findFirstOrThrow({ where: { parentId: null } });
  const product = await db.product.create({ data: { sellerId: seller.id, title: "Sweep beans", description: "For the sweep test", categoryId: cat.id, priceCents: 100, unit: "kg", stock: 7, status: "PUBLISHED" } });
  const threeDaysAgo = new Date(Date.now() - 3 * 86400_000);
  const order = await db.order.create({
    data: {
      number: `DU-SW${String(stamp).slice(-4)}`, buyerId: buyer.id, sellerId: seller.id, paymentMethod: "CASH_ON_DELIVERY",
      subtotalCents: 300, totalCents: 300, deliveryName: "Sweep Buyer", deliveryPhone: "+263770000002", province: "Harare",
      status: "PENDING", statusAt: threeDaysAgo, items: { create: { productId: product.id, title: "Sweep beans", unit: "kg", quantity: 3, unitPriceCents: 100, totalCents: 300 } },
    },
  });

  expect((await request.get("/api/cron/sweep")).status()).toBe(401);
  const res = await request.get("/api/cron/sweep", { headers: { Authorization: `Bearer ${CRON_SECRET}` } });
  expect(res.ok()).toBe(true);
  expect((await res.json()).expired).toBeGreaterThanOrEqual(1);

  const after = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { events: true } });
  expect(after.status).toBe("CANCELLED");
  expect(after.events.at(-1)?.note).toContain("did not respond within 48 hours");
  expect((await db.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(10);
});
