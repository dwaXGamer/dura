import { expect, test } from "@playwright/test";
import { registerMember } from "./helpers";

test("a new buyer lands on My Dura and every buyer page opens", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await registerMember(page, { name: "Area Tester", email: `area${Date.now()}@test.local`, phone: "0719876543", province: "Harare" });

  await expect(page.getByRole("heading", { name: "Hello, Area", level: 1 })).toBeVisible();
  await expect(page.getByText("Waiting on you")).toBeVisible();

  const pages: [string, string][] = [
    ["/orders", "My orders"],
    ["/orders?show=you", "My orders"],
    ["/me/spending", "Spending"],
    ["/me/reviews", "Reviews"],
    ["/me/shops", "Shops near you"],
    ["/me/help", "Help"],
    ["/account", "Account settings"],
    ["/notifications", "Notifications"],
  ];
  for (const [path, title] of pages) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "My Dura" })).toBeVisible();
  }
  await page.goto("/me/shops?province=all");
  await expect(page.getByRole("link", { name: "Visit shop" }).first()).toBeVisible();
  expect(errors).toEqual([]);
});
