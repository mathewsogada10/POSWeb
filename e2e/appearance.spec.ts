import { expect, test } from "@playwright/test";

test("appearance persists across login, workspace settings, reload, logout and print", async ({ page }) => {
  const password = process.env.POS_E2E_PASSWORD;
  if (!password) throw new Error("Set POS_E2E_PASSWORD for an isolated test store.");
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => { if (response.status() >= 500) errors.push(`Server error ${response.status()}: ${new URL(response.url()).pathname}`); });
  await page.goto("/");
  await expect(page.getByLabel("Appearance", { exact: true })).toHaveValue("light");
  await page.getByLabel("Appearance", { exact: true }).selectOption("dark");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await page.reload();
  await expect(page.getByLabel("Appearance", { exact: true })).toHaveValue("dark");
  await page.getByLabel("Username").fill("admin");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in to workspace" }).click();
  await expect(page.getByRole("heading", { name: /^A good day to grow/ })).toBeVisible();
  await expect(page.locator(".card").first()).toHaveCSS("background-color", "rgb(23, 39, 46)");
  await page.screenshot({ path: "test-results/appearance-dashboard-dark.png", fullPage: true });

  for (const path of ["/inventory", "/checkout", "/purchasing", "/sales", "/till", "/team", "/reports", "/settings"]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
    await expect(page.locator(".card").first()).toHaveCSS("background-color", "rgb(23, 39, 46)");
  }
  await expect(page.getByLabel("Appearance", { exact: true })).toHaveValue("dark");
  await page.screenshot({ path: "test-results/appearance-settings-dark.png", fullPage: true });
  await page.getByLabel("Appearance", { exact: true }).selectOption("light");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.locator(".card").first()).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await page.reload();
  await expect(page.getByLabel("Appearance", { exact: true })).toHaveValue("light");
  await page.screenshot({ path: "test-results/appearance-settings-light.png", fullPage: true });
  await page.getByLabel("Appearance", { exact: true }).selectOption("dark");

  await page.goto("/inventory");
  await page.getByRole("button", { name: "Add product", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCSS("background-color", "rgb(23, 39, 46)");
  await page.screenshot({ path: "test-results/appearance-product-dialog-dark.png", fullPage: true });
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.goto("/reports");
  await expect(page.locator("main h1")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.locator(".card").first()).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await page.emulateMedia({ media: "screen" });
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.locator(".sidebar").evaluate((element) => element.getBoundingClientRect().right)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/appearance-reports-mobile-dark.png", fullPage: true });
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  await expect(page.getByLabel("Appearance", { exact: true })).toHaveValue("dark");
  await page.screenshot({ path: "test-results/appearance-login-mobile-dark.png", fullPage: true });
  expect(errors).toEqual([]);
});
