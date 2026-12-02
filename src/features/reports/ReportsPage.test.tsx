import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { WorkspaceContext } from "../../app/WorkspaceContext";
import { api } from "../../shared/api/client";
import { money } from "../../shared/lib/format";
import type { Summary } from "../../shared/types/api";
import ReportsPage from "./ReportsPage";

vi.mock(import("../../shared/api/client"), async (original) => ({
  ...(await original()),
  api: vi.fn(),
}));

const clients: QueryClient[] = [];
afterEach(() => {
  cleanup();
  clients.forEach((client) => client.clear());
  clients.length = 0;
  vi.resetAllMocks();
});

function mockReports(inventoryValue: (to: string) => number) {
  vi.mocked(api).mockImplementation(async (path) => {
    const url = new URL(path, "http://localhost");
    if (url.pathname !== "/api/reports/summary") return [];
    const to = url.searchParams.get("to")!;
    return {
      from: url.searchParams.get("from")!,
      to,
      currency: "KES",
      timeZone: "Africa/Nairobi",
      generatedAt: "2026-12-02T12:00:00Z",
      grossSales: 0,
      discounts: 0,
      returns: 0,
      netSales: 0,
      tax: 0,
      cogs: 0,
      grossProfit: 0,
      margin: null,
      salesCount: 0,
      returnsCount: 0,
      inventoryValue: inventoryValue(to),
      stockLosses: 0,
      lowStockCount: 0,
      unreconciledPayments: 0,
    } satisfies Summary;
  });
}

function renderReports() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <WorkspaceContext.Provider
        value={{
          user: {
            id: "report-user",
            username: "auditor",
            displayName: "Report auditor",
            role: "AUDITOR",
          },
          settings: {
            storeName: "Test store",
            currency: "KES",
            timeZone: "Africa/Nairobi",
            taxMode: "EXCLUSIVE",
            costMethod: "MOVING_WEIGHTED_AVERAGE",
            offlineSales: false,
            electronicPayments: "EXTERNAL",
          },
          notify: vi.fn(),
        }}
      >
        <ReportsPage />
      </WorkspaceContext.Provider>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Inventory valuation" }));
}

it.each([12345.67, 0])(
  "shows the server-calculated inventory total %s immediately below the dated heading",
  async (total) => {
    mockReports(() => total);
    renderReports();
    const field = await screen.findByText("Total inventory value:", {
      exact: false,
    });
    expect(field.textContent).toContain(money(total, "KES"));
    expect(
      screen.getByRole("heading", { name: /Stock value at/ })
        .nextElementSibling,
    ).toBe(field);
  },
);

it("updates the total with the selected end date", async () => {
  let selectedDate = "";
  mockReports((to) => (to === selectedDate ? 9876.54 : 12345.67));
  renderReports();
  const field = await screen.findByText("Total inventory value:", {
    exact: false,
  });
  expect(field.textContent).toContain(money(12345.67, "KES"));
  const to = screen.getByLabelText<HTMLInputElement>("To");
  const previous = new Date(`${to.value}T12:00:00Z`);
  previous.setUTCDate(previous.getUTCDate() - 1);
  selectedDate = previous.toISOString().slice(0, 10);
  fireEvent.change(screen.getByLabelText("From"), {
    target: { value: selectedDate },
  });
  fireEvent.change(to, { target: { value: selectedDate } });
  await waitFor(() =>
    expect(
      screen.getByText("Total inventory value:", { exact: false }).textContent,
    ).toContain(money(9876.54, "KES")),
  );
  expect(
    screen.getByRole("heading", { name: `Stock value at ${selectedDate}` }),
  ).toBeVisible();
});

it("does not invent a zero total when the summary cannot be loaded", async () => {
  vi.mocked(api).mockImplementation(async (path) => {
    if (path.startsWith("/api/reports/summary"))
      throw new Error("Report unavailable");
    return [];
  });
  renderReports();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Report unavailable",
  );
  expect(
    screen.queryByText("Total inventory value:", { exact: false }),
  ).not.toBeInTheDocument();
});
