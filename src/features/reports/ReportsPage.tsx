import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CircleDollarSign,
  Download,
  Printer,
  ReceiptText,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useWorkspace } from "../../app/WorkspaceContext";
import { api } from "../../shared/api/client";
import { FinancialTrendChart } from "../../shared/components/FinancialTrendChart";
import {
  Badge,
  Button,
  Card,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Metric,
  PageHeader,
} from "../../shared/components/ui";
import { money, monthStart, quantity, today } from "../../shared/lib/format";
import type {
  ProductProfit,
  Summary,
  TenderTotal,
  Valuation,
  TrendBucket,
} from "../../shared/types/api";

export default function ReportsPage() {
  const { settings } = useWorkspace(),
    now = today(settings.timeZone);
  const [from, setFrom] = useState(monthStart(now)),
    [to, setTo] = useState(now),
    [interval, setInterval] = useState("WEEK"),
    [tab, setTab] = useState("products");
  const params = `from=${from}&to=${to}`,
    valid = !!from && !!to && from <= to;
  const summary = useQuery({
    queryKey: ["summary", from, to],
    queryFn: () => api<Summary>(`/api/reports/summary?${params}`),
    enabled: valid,
  });
  const products = useQuery({
    queryKey: ["profit", from, to],
    queryFn: () => api<ProductProfit[]>(`/api/reports/products?${params}`),
    enabled: valid && tab === "products",
  });
  const tenders = useQuery({
    queryKey: ["tenders", from, to],
    queryFn: () => api<TenderTotal[]>(`/api/reports/tenders?${params}`),
    enabled: valid && tab === "tenders",
  });
  const valuation = useQuery({
    queryKey: ["valuation", to],
    queryFn: () => api<Valuation[]>(`/api/reports/valuation?to=${to}`),
    enabled: valid && tab === "valuation",
  });
  const s = summary.data;
  const trends = useQuery({
    queryKey: ["financial-trends", from, to, interval],
    queryFn: () =>
      api<TrendBucket[]>(`/api/reports/trends?${params}&interval=${interval}`),
    enabled: valid,
  });
  function preset(type: string) {
    setTo(now);
    if (type === "day") setFrom(now);
    else if (type === "month") setFrom(monthStart(now));
    else {
      const d = new Date(`${now}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() - 6);
      setFrom(d.toISOString().slice(0, 10));
    }
  }
  return (
    <>
      <PageHeader
        title="Reports & insights"
        description="Understand what sold, what it cost, and what you earned."
      >
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer size={16} /> Print / PDF
        </Button>
        <a
          className="button primary"
          href={`/api/reports/profit.csv?${params}`}
        >
          <Download size={16} /> Export profit CSV
        </a>
      </PageHeader>
      <Card className="filter-bar no-print">
        <div className="segmented">
          {[
            ["day", "Today"],
            ["week", "Last 7 days"],
            ["month", "This month"],
          ].map(([value, label]) => (
            <button key={value} onClick={() => preset(value)}>
              {label}
            </button>
          ))}
        </div>
        <Field label="From">
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => setFrom(e.target.value)}
          />
        </Field>
        <Field label="To">
          <input
            type="date"
            value={to}
            min={from}
            onChange={(e) => setTo(e.target.value)}
          />
        </Field>
        <Badge>{settings.timeZone}</Badge>
      </Card>
      {!valid && (
        <div className="notice error">Select a valid start and end date.</div>
      )}
      <ErrorNotice error={summary.error} />
      {summary.isFetching && <Loading />}
      {s && (
        <>
          <div className="report-period">
            {from} through {to}, inclusive · {s.currency} · {s.timeZone}
          </div>
          <div className="metrics">
            <Metric
              label="Net sales"
              value={money(s.netSales, settings.currency)}
              detail={`${s.salesCount} sales · ${s.returnsCount} returns`}
              icon={<CircleDollarSign size={20} />}
            />
            <Metric
              label="Cost of goods sold"
              value={money(s.cogs, settings.currency)}
              detail="Historical cost, less returned original cost"
              icon={<Wallet size={20} />}
            />
            <Metric
              label="Gross profit"
              value={money(s.grossProfit, settings.currency)}
              detail={
                s.margin === null
                  ? "Margin N/A for nonpositive net sales"
                  : `${s.margin.toFixed(2)}% gross margin`
              }
              tone="green"
              icon={<TrendingUp size={20} />}
            />
            <Metric
              label="Net tax collected"
              value={money(s.tax, settings.currency)}
              detail="Sales tax less tax on accepted returns"
              icon={<ReceiptText size={20} />}
            />
          </div>
          <Card className="reconciliation-strip">
            <span>
              Gross sales{" "}
              <strong>{money(s.grossSales, settings.currency)}</strong>
            </span>
            <span>
              - Sale discounts{" "}
              <strong>{money(s.discounts, settings.currency)}</strong>
            </span>
            <span>
              - Net returns{" "}
              <strong>{money(s.returns, settings.currency)}</strong>
            </span>
            <span>
              = Net sales{" "}
              <strong>{money(s.netSales, settings.currency)}</strong>
            </span>
          </Card>
        </>
      )}
      <Card className="trend-card">
        <div className="card-heading">
          <div>
            <h2>Financial trends</h2>
            <p>
              Monday–Sunday weeks or calendar months. First and last periods
              include only your selected dates.
            </p>
          </div>
          <div className="no-print">
            <Field label="Trend grouping">
              <select
                value={interval}
                onChange={(event) => setInterval(event.target.value)}
              >
                <option value="WEEK">Weekly</option>
                <option value="MONTH">Monthly</option>
              </select>
            </Field>
          </div>
        </div>
        <ErrorNotice error={trends.error} />
        {trends.isFetching && <Loading />}
        {valid && trends.data && (
          <FinancialTrendChart
            data={trends.data}
            currency={settings.currency}
          />
        )}
      </Card>
      <Card>
        <div className="tabs no-print">
          {[
            ["products", "Product profitability"],
            ["tenders", "Tender breakdown"],
            ["valuation", "Inventory valuation"],
          ].map(([value, label]) => (
            <button
              className={tab === value ? "active" : ""}
              key={value}
              onClick={() => setTab(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <ErrorNotice
          error={products.error || tenders.error || valuation.error}
        />
        {tab === "products" && (
          <>
            <div className="card-heading">
              <div>
                <h2>Profit by product</h2>
                <p>
                  Net sales minus cost recorded when each unit was sold. Returns
                  use original costs.
                </p>
              </div>
              <Badge>Gross profit, not net earnings</Badge>
            </div>
            {products.data?.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>SKU</th>
                      <th className="number">Net units</th>
                      <th className="number">Net sales</th>
                      <th className="number">COGS</th>
                      <th className="number">Gross profit</th>
                      <th className="number">Margin</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.data.map((p) => (
                      <tr key={p.productId}>
                        <td>
                          <strong>{p.name}</strong>
                        </td>
                        <td className="muted">{p.sku}</td>
                        <td className="number">{quantity(p.quantity)}</td>
                        <td className="number">
                          {money(p.netSales, settings.currency)}
                        </td>
                        <td className="number">
                          {money(p.cogs, settings.currency)}
                        </td>
                        <td className="number strong">
                          {money(p.grossProfit, settings.currency)}
                        </td>
                        <td className="number">
                          {p.margin === null
                            ? "N/A"
                            : `${p.margin.toFixed(2)}%`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty
                title="No product activity in this period"
                text="Choose another date range or complete a sale to see profitability."
              />
            )}
          </>
        )}
        {tab === "tenders" && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tender</th>
                  <th className="number">Sale payments</th>
                  <th className="number">Refunds</th>
                  <th className="number">Net collected</th>
                </tr>
              </thead>
              <tbody>
                {tenders.data?.map((t) => (
                  <tr key={t.method}>
                    <td>{t.method.replace("_", " ")}</td>
                    <td className="number">
                      {money(t.sales, settings.currency)}
                    </td>
                    <td className="number">
                      {money(t.refunds, settings.currency)}
                    </td>
                    <td className="number strong">
                      {money(t.net, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {tab === "valuation" && (
          <>
            <div className="card-heading">
              <div>
                <h2>Stock value at {to}</h2>
                {valid && s && (
                  <p>
                    Total inventory value:{" "}
                    <strong>
                      {money(s.inventoryValue, settings.currency)}
                    </strong>
                  </p>
                )}
                <p>
                  Quantities and cost from posted movements through the selected
                  period end.
                </p>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th className="number">Quantity</th>
                    <th className="number">Historical value</th>
                  </tr>
                </thead>
                <tbody>
                  {valuation.data?.map((v) => (
                    <tr key={v.productId}>
                      <td>
                        <strong>{v.name}</strong>
                      </td>
                      <td>{v.sku}</td>
                      <td className="number">{quantity(v.quantity)}</td>
                      <td className="number">
                        {money(v.value, settings.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
      <div className="notice info">
        <strong>Know what these numbers mean.</strong>
        <span>
          Gross profit excludes operating expenses, payment fees and separately
          recorded stock losses
          {s ? ` (${money(s.stockLosses, settings.currency)} this period)` : ""}
          . These reports are not a full accounting profit-and-loss statement.
          Use Print / PDF to save the selected report as PDF.
        </span>
      </div>
    </>
  );
}
