import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { FinancialTrendChart } from "./FinancialTrendChart";
import type { TrendBucket } from "../types/api";

afterEach(cleanup);
const data: TrendBucket[] = [
  {
    from: "2028-01-01",
    to: "2028-01-02",
    netSales: 100,
    cogs: 60,
    grossProfit: 40,
    tax: 16,
  },
  {
    from: "2028-01-03",
    to: "2028-01-09",
    netSales: -100,
    cogs: -60,
    grossProfit: -40,
    tax: -16,
  },
];

it("plots returns below zero and exposes exact period amounts in an accessible table", () => {
  const { container } = render(
    <FinancialTrendChart data={data} currency="KES" />,
  );
  expect(
    screen.getByRole("img", { name: "Sales, cost, profit and tax trends" }),
  ).toBeVisible();
  const zero = Number(
    container.querySelector(".trend-zero")?.getAttribute("y1"),
  );
  const points = container.querySelectorAll("circle");
  expect(Number(points[0].getAttribute("cy"))).toBeLessThan(zero);
  expect(Number(points[1].getAttribute("cy"))).toBeGreaterThan(zero);
  fireEvent.click(screen.getByText("View trend data"));
  expect(screen.getByRole("table")).toHaveTextContent("2028-01-03");
  expect(screen.getByRole("table")).toHaveTextContent(/-[^0-9]*100\.00/);
  expect(screen.getByRole("table")).toHaveTextContent("Net tax collected");
});

it("handles one zero-activity period and lets readers isolate or hide series without losing the data", () => {
  const { container } = render(
    <FinancialTrendChart
      data={[{ ...data[0], netSales: 0, cogs: 0, grossProfit: 0, tax: 0 }]}
      currency="KES"
    />,
  );
  for (const point of container.querySelectorAll("circle")) {
    expect(Number.isFinite(Number(point.getAttribute("cx")))).toBe(true);
    expect(Number.isFinite(Number(point.getAttribute("cy")))).toBe(true);
  }
  for (const checkbox of screen.getAllByRole("checkbox"))
    fireEvent.click(checkbox);
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(
    screen.getByText("Select at least one series to display."),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("checkbox", { name: "Net sales" }));
  expect(container.querySelectorAll("polyline")).toHaveLength(1);
});
