import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

async function signIn(page: Page, username: string, password: string) {
  await page.goto("/");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in to workspace" }).click();
}

async function write(page: Page, path: string, body: unknown) {
  const csrf = (await page.context().cookies()).find(
    (cookie) => cookie.name === "XSRF-TOKEN",
  );
  if (!csrf) throw new Error("Missing CSRF cookie after sign-in.");
  return page.request.post(path, {
    data: body,
    headers: { "X-XSRF-TOKEN": csrf.value, "Idempotency-Key": randomUUID() },
  });
}

function administratorPassword() {
  const password = process.env.POS_E2E_PASSWORD;
  if (!password)
    throw new Error(
      "Set POS_E2E_PASSWORD for an isolated disposable demo store.",
    );
  return password;
}

test("large catalog paging, exact scanning, supplier table/pickers and weekly/monthly charts", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await signIn(page, "admin", administratorPassword());
  await expect(
    page.getByRole("heading", { name: /^A good day to grow/ }),
  ).toBeVisible();
  const code = `SCALE-${randomUUID().slice(0, 8)}`;
  const products = Array.from({ length: 1000 }, (_, index) => ({
    sku: index === 999 ? code : `${code}-${index}`,
    name:
      index === 999
        ? `ZZZ exact ${code}`
        : `ZZ Catalog ${code} ${String(index).padStart(4, "0")}`,
    category: "Scalability",
    unit: "each",
    barcodes: [],
    sellingPrice: 100,
    taxRate: 16,
    reorderLevel: 0,
    active: true,
    version: null,
  }));
  for (let start = 0; start < products.length; start += 500) {
    expect(
      (
        await write(page, "/api/products/import", {
          products: products.slice(start, start + 500),
        })
      ).ok(),
    ).toBe(true);
  }
  const lookup = await page.request.get(`/api/products/lookup?code=${code}`);
  expect(lookup.ok()).toBe(true);
  const target = await lookup.json();
  expect(
    (
      await write(page, "/api/inventory/receipts", {
        reference: code,
        supplierId: null,
        purchaseOrderId: null,
        landedCost: 0,
        notes: "Paging verification",
        lines: [{ productId: target.id, quantity: 2, unitCost: 60 }],
      })
    ).ok(),
  ).toBe(true);
  const catalogRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/products")
      catalogRequests.push(request.url());
  });
  await page.goto("/checkout");
  await expect(page.locator(".product-tile")).toHaveCount(12);
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(page.locator(".pager")).toContainText("Page 2");
  const input = page.getByLabel("Search or scan a product");
  await input.fill(code);
  await expect(page.locator(".pager")).toContainText("1000 records");
  await input.press("Enter");
  await expect(page.locator(".cart-line")).toContainText(`ZZZ exact ${code}`);
  expect(
    catalogRequests.every(
      (url) => new URL(url).searchParams.get("size") === "12",
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Remove ZZZ exact " + code }).click();

  for (let index = 0; index < 26; index++) {
    expect(
      (
        await write(page, "/api/purchasing/suppliers", {
          name: `${code} supplier ${String(index).padStart(2, "0")}`,
          contact: `Test reference ${index}`,
        })
      ).ok(),
    ).toBe(true);
  }
  await page.goto("/purchasing");
  await page.getByRole("button", { name: "Suppliers", exact: true }).click();
  await page.getByLabel("Search suppliers", { exact: true }).fill(code);
  await expect(page.locator("tbody tr")).toHaveCount(25);
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText(`${code} supplier 25`);
  await page
    .getByRole("button", { name: "Create purchase order", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Unique order reference").fill(`ORDER-${code}`);
  await dialog.getByLabel("Supplier search").fill(code);
  await expect(dialog.locator(".picker-results button")).toHaveCount(10);
  await expect(dialog.locator(".pager")).toContainText("26 records");
  await dialog.getByRole("button", { name: "Next page", exact: true }).click();
  await dialog
    .getByRole("button", {
      name: `${code} supplier 10 Test reference 10`,
      exact: true,
    })
    .click();
  await dialog.getByLabel("Find product to add").fill("Basmati");
  await dialog.getByRole("button", { name: /Basmati rice/ }).click();
  await dialog
    .getByRole("button", { name: "Save draft purchase order" })
    .click();
  await expect(dialog).toHaveCount(0);

  await page.goto("/reports");
  await page.getByLabel("From", { exact: true }).fill("2028-01-29");
  await page.getByLabel("To", { exact: true }).fill("2028-03-02");
  await page.getByLabel("Trend grouping").selectOption("MONTH");
  await expect(
    page.getByRole("img", { name: "Sales, cost, profit and tax trends" }),
  ).toBeVisible();
  await page.getByText("View trend data", { exact: true }).click();
  await expect(page.locator(".trend-data tbody tr")).toHaveCount(3);
  await expect(page.locator(".trend-data tbody")).toContainText("2028-01-29");
  await page.getByLabel("Trend grouping").selectOption("WEEK");
  await expect
    .poll(() => page.locator(".trend-data tbody tr").count())
    .toBeGreaterThan(3);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page
        .locator(".sidebar")
        .evaluate((element) => element.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expect
    .poll(() =>
      page
        .locator(".financial-trend svg")
        .evaluate((element) =>
          Math.abs(
            (element as SVGSVGElement).viewBox.baseVal.width -
              element.getBoundingClientRect().width,
          ),
        ),
    )
    .toBeLessThan(2);
  expect(
    await page
      .getByLabel("Trend grouping")
      .evaluate((element) => element.getBoundingClientRect().width),
  ).toBeGreaterThan(100);
  await page.screenshot({
    path: "test-results/improvements-chart-mobile.png",
    fullPage: true,
  });
});

test("admin-issued temporary password gates a restored browser session until a private password is set", async ({
  page,
}) => {
  const adminPassword = administratorPassword();
  await signIn(page, "admin", adminPassword);
  await expect(
    page.getByRole("heading", { name: /^A good day to grow/ }),
  ).toBeVisible();
  const username = `recovery-${randomUUID().slice(0, 8)}`,
    original = randomUUID(),
    permanent = randomUUID();
  const created = await write(page, "/api/auth/users", {
    username,
    displayName: `Recovery ${username}`,
    role: "CASHIER",
    password: original,
  });
  expect(created.ok()).toBe(true);
  const user = await created.json();
  const nativeLogin = await write(page, "/api/auth/login", {
    username,
    password: original,
    android: true,
  });
  const nativeToken = (await nativeLogin.json()).token;
  await page.goto("/team");
  await page
    .getByRole("row")
    .filter({ hasText: username })
    .getByRole("button", { name: "Reset password", exact: true })
    .click();
  await page.getByLabel("Your administrator password").fill(adminPassword);
  await page
    .getByRole("button", { name: "Generate temporary password" })
    .click();
  await expect(
    page.getByLabel("Temporary password", { exact: true }),
  ).not.toHaveValue("");
  const temporary = await page
    .getByLabel("Temporary password", { exact: true })
    .inputValue();
  const storage = await page.evaluate(() => JSON.stringify(localStorage));
  expect(storage).not.toContain(temporary);
  expect(storage).not.toContain(adminPassword);
  expect(
    (
      await page.request.get("/api/auth/me", {
        headers: { Authorization: `Bearer ${nativeToken}` },
      })
    ).status(),
  ).toBe(401);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(
    page.getByRole("row").filter({ hasText: username }),
  ).toContainText("Password change required");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await signIn(page, username, temporary);
  await expect(
    page.getByRole("heading", { name: "Set your new password" }),
  ).toBeVisible();
  expect((await page.request.get("/api/products")).status()).toBe(403);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Set your new password" }),
  ).toBeVisible();
  expect(
    await page
      .getByRole("link", { name: "Point of sale", exact: true })
      .count(),
  ).toBe(0);
  await page.getByLabel("Temporary password", { exact: true }).fill(temporary);
  await page.getByLabel("New password (12-72 characters)").fill(permanent);
  await page.getByLabel("Confirm new password").fill(permanent);
  await page
    .getByRole("button", { name: "Update password & sign out" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Welcome back." }),
  ).toBeVisible();
  const invalid = await write(page, "/api/auth/login", {
    username,
    password: temporary,
    android: true,
  });
  expect(invalid.status()).toBe(401);
  await signIn(page, username, permanent);
  await expect(
    page.getByRole("heading", { name: "Point of sale", exact: true }),
  ).toBeVisible();
  expect((await page.request.get("/api/auth/me")).ok()).toBe(true);
  expect((await page.request.get("/api/auth/users")).status()).toBe(403);
  expect(user.username).toBe(username);
});
