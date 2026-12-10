import { expect, test } from "@playwright/test";

test("home, market and security headers", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const res = await page.goto("/");
  expect(res?.headers()["content-security-policy"]).toContain("nonce-");
  expect(res?.headers()["x-frame-options"]).toBe("DENY");
  await expect(page.getByRole("heading", { name: /Farm goods, straight from the people who grow them/, level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Dura home" }).first()).toBeVisible();
  await page.getByRole("link", { name: "Livestock" }).first().click();
  await expect(page).toHaveURL(/cat=livestock/);
  await expect(page.getByRole("heading", { name: "Livestock" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("private pages send signed-out visitors to sign in", async ({ page }) => {
  for (const p of ["/cart", "/sell", "/admin", "/orders"]) {
    await page.goto(p);
    await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(p)}`));
  }
});

test("wrong password is refused", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("nobody@test.local");
  await page.getByLabel("Password").fill("not the right one at all");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator(".notice.err")).toContainText("do not match");
});
