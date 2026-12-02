import { useEffect, useId, useRef, useState } from "react";
import type { TrendBucket } from "../types/api";
import { money } from "../lib/format";

const series = [
  {
    key: "netSales",
    label: "Net sales",
    color: "var(--trend-sales)",
    dash: "",
  },
  {
    key: "cogs",
    label: "Cost of goods sold",
    color: "var(--trend-cost)",
    dash: "8 4",
  },
  {
    key: "grossProfit",
    label: "Gross profit",
    color: "var(--trend-profit)",
    dash: "3 3",
  },
  {
    key: "tax",
    label: "Net tax collected",
    color: "var(--trend-tax)",
    dash: "10 3 2 3",
  },
] as const;
type SeriesKey = (typeof series)[number]["key"];

export function FinancialTrendChart({
  data,
  currency,
}: {
  data: TrendBucket[];
  currency: string;
}) {
  const titleId = useId(),
    descriptionId = useId();
  const figure = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(960);
  useEffect(() => {
    if (!figure.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(240, Math.floor(entry.contentRect.width))),
    );
    observer.observe(figure.current);
    return () => observer.disconnect();
  }, []);
  const [visible, setVisible] = useState<SeriesKey[]>(
    series.map((item) => item.key),
  );
  const selected = series.filter((item) => visible.includes(item.key));
  const values = data.flatMap((bucket) =>
    selected.map((item) => bucket[item.key]),
  );
  const minimum = Math.min(0, ...values),
    maximum = Math.max(0, ...values);
  const span = maximum - minimum || 1;
  const left = 65,
    right = width - 20,
    plotWidth = right - left;
  const x = (index: number) =>
    left +
    (data.length > 1 ? (index * plotWidth) / (data.length - 1) : plotWidth / 2);
  const labelStep = Math.ceil(
    data.length / Math.max(1, Math.floor(plotWidth / 90)),
  );
  const y = (value: number) => 245 - ((value - minimum) * 215) / span;
  const compact = new Intl.NumberFormat(undefined, {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const date = (value: string) =>
    new Date(`${value}T12:00:00Z`).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  return (
    <figure ref={figure} className="financial-trend">
      <div className="trend-legend no-print" aria-label="Visible chart series">
        {series.map((item) => (
          <label key={item.key} data-visible={visible.includes(item.key)}>
            <input
              type="checkbox"
              checked={visible.includes(item.key)}
              onChange={(event) =>
                setVisible((previous) =>
                  event.target.checked
                    ? [...previous, item.key]
                    : previous.filter((key) => key !== item.key),
                )
              }
            />
            <span
              className="trend-swatch"
              style={{
                borderColor: item.color,
                borderStyle: item.dash ? "dashed" : "solid",
              }}
            />
            {item.label}
          </label>
        ))}
      </div>
      {data.length && selected.length ? (
        <svg
          viewBox={`0 0 ${width} 305`}
          role="img"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
        >
          <title id={titleId}>Sales, cost, profit and tax trends</title>
          <desc id={descriptionId}>
            Amounts in {currency}. Each point represents the inclusive dates
            shown in the data table below. Negative values represent net
            returns.
          </desc>
          {[0, 1, 2, 3, 4].map((tick) => {
            const value = minimum + (span * tick) / 4;
            return (
              <g key={tick}>
                <line
                  x1={left}
                  x2={right}
                  y1={y(value)}
                  y2={y(value)}
                  className="trend-grid"
                />
                <text x={left - 12} y={y(value) + 4} textAnchor="end">
                  {compact.format(value)}
                </text>
              </g>
            );
          })}
          <line
            x1={left}
            x2={right}
            y1={y(0)}
            y2={y(0)}
            className="trend-zero"
          />
          {data.map((bucket, index) =>
            index % labelStep === 0 || index === data.length - 1 ? (
              <text
                key={bucket.from}
                x={x(index)}
                y="276"
                textAnchor={
                  index === 0
                    ? "start"
                    : index === data.length - 1
                      ? "end"
                      : "middle"
                }
              >
                {date(bucket.from)}
              </text>
            ) : null,
          )}
          {selected.map((item) => (
            <g key={item.key}>
              <polyline
                fill="none"
                stroke={item.color}
                strokeWidth="2.5"
                strokeDasharray={item.dash}
                points={data
                  .map((bucket, index) => `${x(index)},${y(bucket[item.key])}`)
                  .join(" ")}
              />
              {data.map((bucket, index) => (
                <circle
                  key={bucket.from}
                  cx={x(index)}
                  cy={y(bucket[item.key])}
                  r="3.5"
                  fill={item.color}
                >
                  <title>{`${bucket.from} – ${bucket.to}: ${item.label} ${money(bucket[item.key], currency)}`}</title>
                </circle>
              ))}
            </g>
          ))}
          <text x={left} y="300">
            {currency}
          </text>
        </svg>
      ) : (
        <p>
          {data.length
            ? "Select at least one series to display."
            : "No periods in this date range."}
        </p>
      )}
      <figcaption>
        Sales exclude tax. Cost uses historical buying costs; returns subtract
        their original amounts on the return date. Gross profit is before
        operating expenses.
      </figcaption>
      <details className="trend-data">
        <summary>View trend data</summary>
        <div className="table-wrap">
          <table>
            <caption>Financial trend data ({currency})</caption>
            <thead>
              <tr>
                <th>Inclusive period</th>
                {series.map((item) => (
                  <th className="number" key={item.key}>
                    {item.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((bucket) => (
                <tr key={bucket.from}>
                  <th scope="row">
                    {bucket.from} – {bucket.to}
                  </th>
                  {series.map((item) => (
                    <td className="number" key={item.key}>
                      {money(bucket[item.key], currency)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
