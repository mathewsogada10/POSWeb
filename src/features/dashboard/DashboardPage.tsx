import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  ChartNoAxesCombined,
  CircleDollarSign,
  Clock3,
  Plus,
  ReceiptText,
  ScanBarcode,
  TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useWorkspace } from "../../app/WorkspaceContext";
import { api } from "../../shared/api/client";
import {
  Badge,
  Card,
  Empty,
  ErrorNotice,
  Loading,
  Metric,
  PageHeader,
} from "../../shared/components/ui";
import {
  dateTime,
  manages,
  money,
  monthStart,
  quantity,
  today,
} from "../../shared/lib/format";
import type {
  DailySales,
  Page,
  Product,
  Sale,
  Summary,
} from "../../shared/types/api";

export default function DashboardPage() {
  const { settings, user } = useWorkspace(),
    to = today(settings.timeZone),
    from = monthStart(to),
    params = `from=${from}&to=${to}`;
  const summary = useQuery({
    queryKey: ["summary", from, to],
    queryFn: () => api<Summary>(`/api/reports/summary?${params}`),
  });
  const daily = useQuery({
    queryKey: ["daily", from, to],
    queryFn: () => api<DailySales[]>(`/api/reports/daily?${params}`),
  });
  const sales = useQuery({
    queryKey: ["sales", "", 0],
    queryFn: () => api<Page<Sale>>("/api/sales"),
  });
  const low = useQuery({
    queryKey: ["products", "low"],
    queryFn: () => api<Page<Product>>("/api/products?low=true&size=5"),
  });
  if (summary.isPending) return <Loading />;
  const s = summary.data,
    canSell = manages(user.role);
  return (
    <>
      <PageHeader
        title={`A good day to grow, ${user.displayName.split(" ")[0]}.`}
        description="Here's a clear picture of how your store is doing."
      >
        <div className="date-pill">
          <Clock3 size={16} /> {from} - {to}
        </div>
        {canSell && (
          <Link className="button primary" to="/checkout">
            <Plus size={17} /> New sale
          </Link>
        )}
      </PageHeader>
      <ErrorNotice error={summary.error} />
      {s && (
        <div className="metrics">
          <Metric
            label="Net sales"
            value={money(s.netSales, settings.currency)}
            detail={`${s.salesCount} completed sales this month`}
            icon={<CircleDollarSign size={20} />}
          />
          <Metric
            label="Gross profit"
            value={money(s.grossProfit, settings.currency)}
            detail={
              s.margin === null
                ? "No positive net sales in this period"
                : `${s.margin.toFixed(2)}% gross margin · before expenses`
            }
            icon={<TrendingUp size={20} />}
            tone="green"
          />
          <Metric
            label="Inventory value"
            value={money(s.inventoryValue, settings.currency)}
            detail="Historical cost · at period end"
            icon={<Boxes size={20} />}
          />
          <Metric
            label="Needs attention"
            value={s.lowStockCount + s.unreconciledPayments}
            detail={`${s.lowStockCount} low-stock items · ${s.unreconciledPayments} unreconciled tenders`}
            icon={<ChartNoAxesCombined size={20} />}
            tone="amber"
          />
        </div>
      )}
      <div className="dashboard-grid">
        <Card className="sales-chart">
          <div className="card-heading">
            <div>
              <h2>Sales at a glance</h2>
              <p>Net sales by business day, after discounts and returns.</p>
            </div>
            <Badge>This month</Badge>
          </div>
          <ErrorNotice error={daily.error} />
          {daily.data && (
            <>
              <div className="chart-total">
                {money(s?.netSales, settings.currency)}
                <span>
                  <span className="legend-dot" /> Net sales
                </span>
              </div>
              <div className="bar-chart" aria-label="Daily net sales chart">
                {daily.data.map((d) => {
                  const max = Math.max(
                    1,
                    ...daily.data.map((x) => Math.abs(x.netSales)),
                  );
                  return (
                    <div
                      className="bar-column"
                      key={d.date}
                      title={`${d.date}: ${money(d.netSales, settings.currency)}`}
                    >
                      <div
                        className={`chart-bar ${d.netSales < 0 ? "negative" : ""}`}
                        style={{
                          height: `${Math.max(2, (Math.abs(d.netSales) / max) * 100)}%`,
                        }}
                      />
                      <span>{d.date.slice(8)}</span>
                    </div>
                  );
                })}
              </div>
              <div className="chart-caption">
                <span>{from}</span>
                <span>{settings.timeZone} · tax excluded</span>
                <span>{to}</span>
              </div>
            </>
          )}
        </Card>
        <Card className="quick-card">
          <div className="card-heading">
            <div>
              <h2>Keep things moving</h2>
              <p>Your everyday shortcuts.</p>
            </div>
          </div>
          {canSell && (
            <Link className="quick-link" to="/checkout">
              <span className="quick-icon mint">
                <ScanBarcode size={21} />
              </span>
              <span>
                <strong>Make a sale</strong>
                <small>Scan, add to cart, and checkout</small>
              </span>
              <ArrowUpRight size={18} />
            </Link>
          )}
          {canSell && (
            <Link className="quick-link" to="/inventory">
              <span className="quick-icon blue">
                <ArrowDownLeft size={21} />
              </span>
              <span>
                <strong>Receive inventory</strong>
                <small>Keep stock and buying costs current</small>
              </span>
              <ArrowUpRight size={18} />
            </Link>
          )}
          <Link className="quick-link" to="/reports">
            <span className="quick-icon amber">
              <ReceiptText size={21} />
            </span>
            <span>
              <strong>Explore reports</strong>
              <small>Understand sales and profitability</small>
            </span>
            <ArrowUpRight size={18} />
          </Link>
          <div className="insight-note">
            <span className="status-dot" />
            <div>
              <strong>Numbers with a reliable foundation.</strong>
              <p>
                Profit uses the inventory cost recorded at each sale, not
                today's buying price.
              </p>
            </div>
          </div>
        </Card>
      </div>
      <div className="dashboard-grid lower">
        <Card>
          <div className="card-heading">
            <div>
              <h2>Recent sales</h2>
              <p>Every transaction, connected.</p>
            </div>
            <Link className="text-link" to="/sales">
              View all <ArrowUpRight size={15} />
            </Link>
          </div>
          <ErrorNotice error={sales.error} />
          {sales.data?.items.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Receipt</th>
                    <th>Cashier</th>
                    <th>Time</th>
                    <th className="number">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.data.items.slice(0, 5).map((sale) => (
                    <tr key={sale.id}>
                      <td>
                        <strong>{sale.reference}</strong>
                      </td>
                      <td>{sale.cashier}</td>
                      <td className="muted">
                        {dateTime(sale.createdAt, settings.timeZone)}
                      </td>
                      <td className="number strong">
                        {money(sale.total, settings.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="Your first sale starts here"
              text="Completed sales will appear here. Demo inventory does not include fictitious transactions."
            />
          )}
        </Card>
        <Card>
          <div className="card-heading">
            <div>
              <h2>Running low</h2>
              <p>Give these shelves a little attention.</p>
            </div>
            <Badge tone="amber">{s?.lowStockCount ?? "--"} items</Badge>
          </div>
          <ErrorNotice error={low.error} />
          {low.data?.items.length ? (
            <div className="stock-list">
              {low.data.items.map((p) => (
                <div className="stock-row" key={p.id}>
                  <div className="product-avatar">{p.category.slice(0, 1)}</div>
                  <div>
                    <strong>{p.name}</strong>
                    <small>{p.sku}</small>
                  </div>
                  <Badge tone="amber">{quantity(p.quantity)} left</Badge>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              title="Stock is in good shape"
              text="Products at or below their reorder level appear here."
            />
          )}
        </Card>
      </div>
    </>
  );
}
