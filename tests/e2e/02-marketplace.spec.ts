import path from "node:path";
import { expect, test } from "@playwright/test";
import { ADMIN } from "./global-setup";
import { db, lastMessageTo, registerMember, signIn } from "./helpers";

const stamp = Date.now();
const SELLER = { name: "Test Grower", business: `Test Farm ${stamp}`, email: `grower${stamp}@test.local`, phone: "0771234567", province: "Mashonaland East" };
const BUYER = { name: "Test Buyer", email: `buyer${stamp}@test.local`, phone: "+263 77 765 4321" };

test.describe.configure({ mode: "serial" });

test("full order journey: shop approval, bulk price, delivery quote, payment, review, dispute", async ({ page }) => {
  // A member signs up and opens a shop in the same step, then lists a product with a bulk price while waiting.
  await registerMember(page, SELLER);
  await expect(page.getByText("Waiting for approval")).toBeVisible();
  await page.goto("/sell/settings");
  await page.getByLabel("EcoCash number and name").fill("077 123 4567 (Test Grower)");
  await page.getByRole("button", { name: "Save shop settings" }).click();
  await expect(page.getByText("Shop settings saved")).toBeVisible();

  await page.goto("/sell/products/new");
  await page.getByLabel("Product name").fill("Grade A white maize");
  await page.getByLabel("Category").selectOption({ label: "Grains & Cereals" });
  await page.getByLabel("Description").fill("Clean, dry white maize from this season. 50 kg bags.");
  await page.getByLabel("Price", { exact: true }).fill("18.50");
  await page.getByLabel("Per").selectOption("bag");
  await page.getByLabel("In stock").fill("10");
  await page.locator("#tierQty0").fill("5");
  await page.locator("#tierPrice0").fill("17.00");
  await page.getByLabel("Add photos").setInputFiles(path.join(import.meta.dirname, "fixtures", "maize.jpg"));
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Saved and live")).toBeVisible();
  const productUrl = await page.getByRole("link", { name: "View", exact: true }).first().getAttribute("href");

  // Not public until the shop is approved.
  await page.context().clearCookies();
  expect((await page.goto(productUrl!))?.status()).toBe(404);

  // Admin approves the shop; the seller gets an alert by phone.
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/admin/users?shop=PENDING");
  await page.locator("tr", { hasText: SELLER.business }).getByRole("button", { name: "Approve shop" }).click();
  await expect(page.locator("tr", { hasText: SELLER.business })).toHaveCount(0);
  await expect.poll(() => lastMessageTo("+263771234567")).toContain("Your shop is approved");

  // Buyer finds it with full-text search (stemming: "maizes" finds "maize") and buys 5 bags at the bulk price.
  await registerMember(page, BUYER);
  await page.goto("/market?q=white+maizes");
  await page.getByRole("link", { name: /Grade A white maize/ }).click();
  await expect(page.getByText("Buy more, pay less")).toBeVisible();
  await page.getByLabel("Quantity in bag").fill("5");
  await expect(page.getByText("bulk price $17.00 each")).toBeVisible();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("Added to your cart")).toBeVisible();
  await page.goto("/cart");
  await expect(page.getByText("$85.00").first()).toBeVisible();
  await page.getByRole("link", { name: "Checkout" }).click();
  await page.getByRole("radio", { name: /^Delivery/ }).check();
  await page.getByLabel("Address").fill("12 Test Road, Avondale");
  await page.getByLabel("Town or city").fill("Harare");
  await page.getByLabel("Your province").selectOption("Harare");
  await page.getByRole("radio", { name: /^EcoCash/ }).check();
  await page.getByRole("button", { name: /Place order/ }).click();
  await expect(page.locator(".page-head .badge")).toHaveText("Waiting for supplier");
  const orderUrl = new URL(page.url()).pathname;
  const orderId = orderUrl.split("/").pop()!;
  await expect.poll(() => lastMessageTo("+263771234567")).toContain("New order");

  // Stock went down by 5.
  await page.goto(productUrl!);
  await expect(page.getByText("5 bag").first()).toBeVisible();

  // Buyer messages the seller.
  await page.goto(orderUrl);
  await page.getByRole("link", { name: "Message supplier" }).click();
  await page.getByLabel("Message", { exact: true }).fill("Can you deliver on Saturday?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator(".bubble.me", { hasText: "Saturday" })).toBeVisible();

  // Seller accepts with a delivery fee, so the buyer must approve it.
  await signIn(page, SELLER.email);
  await page.goto(`/sell/orders/${orderId}`);
  await page.getByLabel(/Delivery fee/).fill("4.00");
  await page.getByRole("button", { name: "Accept order" }).click();
  await expect(page.locator(".page-head .badge")).toHaveText("Delivery fee to approve");

  await signIn(page, BUYER.email);
  await page.goto(orderUrl);
  await expect(page.getByText("can deliver for")).toContainText("$4.00");
  await page.getByRole("button", { name: "Accept delivery fee" }).click();
  await expect(page.locator(".page-head .badge")).toHaveText("Confirmed");
  await expect(page.locator(".sum .total")).toContainText("$89.00");
  // Seller's EcoCash details now show, and the buyer reports their payment reference.
  await expect(page.locator(".payto")).toContainText("077 123 4567");
  await page.getByLabel(/Already paid/).fill("MP261116.1234.TEST");
  await page.getByRole("button", { name: "Tell the supplier I paid" }).click();
  await expect(page.getByText("MP261116.1234.TEST", { exact: true })).toBeVisible();

  // Seller confirms the money arrived and ships.
  await signIn(page, SELLER.email);
  await page.goto(`/sell/orders/${orderId}`);
  await expect(page.getByText("MP261116.1234.TEST").first()).toBeVisible();
  await page.getByRole("button", { name: "I received $89.00" }).click();
  await expect(page.locator(".badge").getByText("Paid", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Mark on the way" }).click();
  await expect(page.locator(".page-head .badge")).toHaveText("On the way");

  // The seller can shop too: their own product shows "Edit", and their purchases page works.
  await page.goto(productUrl!);
  await expect(page.getByRole("link", { name: "Edit this product" })).toBeVisible();
  expect((await page.goto("/orders"))?.status()).toBe(200);

  // A member without a shop is sent to open one instead of seeing seller pages.
  await signIn(page, BUYER.email);
  await page.goto(`/sell/orders/${orderId}`);
  await expect(page).toHaveURL(/\/sell\/join/);

  // Buyer confirms, reviews, then reports a problem; admin decides it.
  await page.goto(orderUrl);
  await page.getByRole("button", { name: "I received it" }).click();
  await expect(page.locator(".page-head .badge")).toHaveText("Completed");
  await page.locator("label[title='5 stars']").click();
  await page.getByLabel("Your review").fill("Clean maize, delivered on time.");
  await page.getByRole("button", { name: "Post review" }).click();
  await expect(page.getByText('"Clean maize, delivered on time."')).toBeVisible();

  await page.getByText("Something wrong with this order?").click();
  await page.getByLabel("What went wrong").selectOption("SHORT");
  await page.getByLabel("What happened").fill("One bag was only half full.");
  await page.getByRole("button", { name: "Report a problem" }).click();
  await expect(page.getByText("Problem reported, waiting for the Dura team")).toBeVisible();

  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/admin/disputes");
  const card = page.locator(".card", { hasText: "One bag was only half full." });
  await card.getByLabel(/Decision and reason/).fill("Seller sent a photo of five full bags at loading. Released.");
  await card.getByRole("button", { name: "Supplier is right: complete order" }).click();
  await expect(page.getByText("No open disputes")).toBeVisible();
  const dispute = await db.dispute.findUniqueOrThrow({ where: { orderId } });
  expect(dispute.outcome).toBe("RELEASE_SUPPLIER");
  await expect.poll(() => lastMessageTo("+263777654321")).toContain("decided in the supplier's favour");

  await page.goto(productUrl!);
  await expect(page.getByText("Clean maize, delivered on time.")).toBeVisible();
});
