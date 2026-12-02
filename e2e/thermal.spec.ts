import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { Sale } from "../src/shared/types/api";

test("58/80 mm printing isolates a long-name receipt, wraps amounts and persists the paper preference", async ({
  page,
}) => {
  const password = process.env.POS_E2E_PASSWORD;
  if (!password)
    throw new Error("Set POS_E2E_PASSWORD for an isolated test store.");
  const timestamp = new Date().toISOString(),
    id = randomUUID();
  const sale: Sale = {
    id,
    reference: `R-${"7".repeat(48)}`,
    storeName: "LongStoreName".repeat(9).slice(0, 100),
    currency: "KES",
    cashier: "cashier".repeat(8).slice(0, 50),
    register: "Long register ".repeat(7).slice(0, 80),
    createdAt: timestamp,
    net: 999999.99,
    discount: 0,
    tax: 160000,
    total: 1159999.99,
    cost: 600000,
    changeAmount: 40000.01,
    lines: [
      {
        id: randomUUID(),
        productId: randomUUID(),
        name: "LongProductNameWithoutSpaces".repeat(6).slice(0, 150),
        sku: "SKU-" + "7".repeat(46),
        unit: "each",
        quantity: 1,
        unitPrice: 999999.99,
        discount: 0,
        net: 999999.99,
        tax: 160000,
        cost: 600000,
        returnedQuantity: 0,
      },
    ],
    payments: [
      {
        id: randomUUID(),
        method: "CASH",
        amount: 1200000,
        externalReference: null,
        status: "RECORDED",
        refund: false,
        reference: "Test tender",
        createdAt: timestamp,
        reconciledBy: null,
        reconciliationNote: "",
      },
    ],
  };
  await page.route(/\/api\/sales(?:\?.*)?$/, (route) =>
    route.fulfill({
      json: { items: [sale], page: 0, size: 25, total: 1, pages: 1 },
    }),
  );
  await page.route(new RegExp(`/api/sales/${id}/returns`), (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto("/");
  await page.getByLabel("Username").fill("admin");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in to workspace" }).click();
  await expect(
    page.getByRole("heading", { name: /^A good day to grow/ }),
  ).toBeVisible();
  await page.goto("/sales");
  await page.getByRole("button", { name: "Receipt", exact: true }).click();
  for (const paper of ["58", "80"]) {
    await page.getByLabel("Receipt paper").selectOption(paper);
    await page.emulateMedia({ media: "print" });
    const receipt = page.locator(".receipt");
    await expect(receipt).toBeVisible();
    expect(
      await receipt.evaluate(
        (element) => element.getBoundingClientRect().width,
      ),
    ).toBeCloseTo(((paper === "58" ? 48 : 72) * 96) / 25.4, 0);
    const overflow = await receipt.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return [...element.querySelectorAll("*")]
        .filter((child) => {
          const rect = child.getBoundingClientRect();
          return (
            rect.width > 0 &&
            (rect.left < bounds.left - 1 || rect.right > bounds.right + 1)
          );
        })
        .map((child) => child.tagName);
    });
    expect(overflow).toEqual([]);
    expect(
      await receipt
        .locator(".receipt-number")
        .evaluateAll((elements) =>
          elements.every((element) => element.getClientRects().length === 1),
        ),
    ).toBe(true);
    await expect(page.locator(".sidebar")).toBeHidden();
    await expect(page.locator(".return-history")).toBeHidden();
    await receipt.screenshot({ path: `test-results/thermal-${paper}mm.png` });
    const pdf = await page.pdf({
      path: `test-results/thermal-${paper}mm.pdf`,
      width: `${paper}mm`,
      height: "300mm",
      printBackground: true,
    });
    expect(pdf.toString("latin1").match(/\/Type \/Page\b/g)?.length).toBe(1);
    await page.emulateMedia({ media: "screen" });
  }
  await page.reload();
  await page.getByRole("button", { name: "Receipt", exact: true }).click();
  await expect(page.getByLabel("Receipt paper")).toHaveValue("80");
});
