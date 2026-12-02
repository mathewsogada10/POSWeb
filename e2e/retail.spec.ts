import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("receive, sell with change, report historical profit, return and close till", async ({ page }) => {
  const password = process.env.POS_E2E_PASSWORD;
  if (!password) throw new Error("Set POS_E2E_PASSWORD for an isolated demo database, not a production store.");
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => { if (response.status() >= 500) errors.push(`Server error ${response.status()}: ${new URL(response.url()).pathname}`); });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  await page.getByLabel("Appearance", { exact: true }).selectOption("dark");
  await page.screenshot({ path: "test-results/login-desktop.png", fullPage: true });
  await page.getByLabel("Username").fill("admin");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in to workspace" }).click();
  await expect(page.getByRole("heading", { name: /^A good day to grow/ })).toBeVisible();
  await page.screenshot({ path: "test-results/dashboard-desktop.png", fullPage: true });

  await page.getByRole("link", { name: "Cash & tills", exact: true }).click();
  await page.getByLabel("Register", { exact: true }).selectOption({ label: "Main counter" });
  await page.getByLabel("Opening cash float").fill("1000");
  await page.getByRole("button", { name: "Open till" }).click();
  await expect(page.getByText("Till is open", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Inventory", exact: true }).click();
  const stockRow = page.getByRole("row").filter({ hasText: "Basmati rice 1 kg" });
  await stockRow.getByRole("button", { name: "Receive Basmati rice 1 kg", exact: true }).click();
  await page.getByLabel("Unique supplier delivery / receipt reference").fill(`E2E-${randomUUID()}`);
  await page.getByLabel("Quantity", { exact: true }).fill("2");
  await page.getByLabel("Actual unit buying cost").fill("200");
  await page.getByRole("button", { name: "Post receipt" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("link", { name: "Point of sale", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Point of sale", exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Basmati rice 1 kg/ }).click();
  await page.getByRole("button", { name: "Collect payment" }).click();
  await page.getByLabel("Amount", { exact: true }).fill("400");
  const posted = page.waitForResponse((response) => response.url().endsWith("/api/sales") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Complete sale", exact: true }).click();
  const response = await posted;
  expect(response.ok()).toBe(true);
  const sale = await response.json();
  expect(sale.total).toBe(320);
  expect(sale.changeAmount).toBe(80);
  expect(sale.cost).toBeCloseTo(238.181818, 6);
  await expect(page.getByRole("dialog")).toContainText(sale.reference);
  await page.screenshot({ path: "test-results/receipt-desktop.png", fullPage: true });
  await page.getByRole("button", { name: "Close dialog" }).click();

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const report = await page.request.get(`/api/reports/summary?from=${today}&to=${today}`);
  expect(report.ok()).toBe(true);
  expect((await report.json()).grossProfit).toBeCloseTo(81.818182, 6);

  await page.getByRole("link", { name: "Sales & returns", exact: true }).click();
  await page.getByRole("row").filter({ hasText: sale.reference }).getByRole("button", { name: "Return", exact: true }).click();
  await page.getByLabel("Return reason").fill("E2E sellable return");
  await page.getByLabel("Return quantity for Basmati rice 1 kg").fill("1");
  await expect(page.getByRole("button", { name: "Record refund & return" })).toBeEnabled();
  await page.getByRole("button", { name: "Record refund & return" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("link", { name: "Reports", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Reports & insights" })).toBeVisible();
  await page.screenshot({ path: "test-results/reports-desktop.png", fullPage: true });
  const afterReturn = await page.request.get(`/api/reports/summary?from=${today}&to=${today}`);
  expect((await afterReturn.json()).grossProfit).toBe(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.locator(".sidebar").evaluate((element) => element.getBoundingClientRect().right)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: "test-results/reports-mobile.png", fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "Cash & tills", exact: true }).click();
  await page.getByRole("button", { name: "Count & close till" }).click();
  await page.getByLabel("Actual cash counted").fill("1000");
  await page.getByRole("button", { name: "Close and lock till", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Open till" })).toBeVisible();
  expect(errors).toEqual([]);
  const docs = await page.request.get("/v3/api-docs");
  expect(docs.ok()).toBe(true);
  expect((await docs.json()).openapi).toMatch(/^3\./);
  const swagger = await page.request.get("/swagger-ui/index.html");
  expect(swagger.ok()).toBe(true);
});
