import { Printer } from "lucide-react";
import type { CSSProperties } from "react";
import { Button, Field } from "../../shared/components/ui";
import { usePersistentState } from "../../shared/hooks/usePersistentState";
import { dateTime, quantity } from "../../shared/lib/format";
import type { Sale } from "../../shared/types/api";
import { useWorkspace } from "../../app/WorkspaceContext";

const amount = new Intl.NumberFormat("en", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function Receipt({
  sale,
  copy = false,
}: {
  sale: Sale;
  copy?: boolean;
}) {
  const { settings } = useWorkspace();
  const [paper, setPaper] = usePersistentState<"58" | "80">(
    "pos.receipt.paperWidth",
    "80",
    (value): value is "58" | "80" => value === "58" || value === "80",
  );
  const printStyle: CSSProperties & { "--receipt-width": string } = {
    "--receipt-width": paper === "58" ? "48mm" : "72mm",
  };
  return (
    <>
      <div className="receipt" data-paper={paper} style={printStyle}>
        <div className="receipt-title">
          <span className="receipt-brand">m</span>
          <h2>{sale.storeName}</h2>
          <p>{copy ? "RECEIPT COPY" : "SALES RECEIPT"}</p>
          <strong>{sale.reference}</strong>
          <small>{dateTime(sale.createdAt, settings.timeZone)}</small>
        </div>
        <div className="receipt-meta">
          <span>Cashier: {sale.cashier}</span>
          <span>Register: {sale.register}</span>
        </div>
        <p className="receipt-currency">All amounts in {sale.currency}</p>
        <div className="receipt-items-heading">
          <span>Item / quantity</span>
          <span>Total</span>
        </div>
        <ol className="receipt-items" aria-label="Purchased items">
          {sale.lines.map((line) => (
            <li key={line.id} className="receipt-item">
              <strong className="receipt-item-name">{line.name}</strong>
              <div className="receipt-item-values">
                <span>
                  <span className="receipt-number">
                    {quantity(line.quantity)}
                  </span>{" "}
                  ×{" "}
                  <span className="receipt-number">
                    {amount.format(line.unitPrice)}
                  </span>{" "}
                  each before tax
                </span>
                <strong className="receipt-number">
                  {amount.format(line.net + line.tax)}
                </strong>
              </div>
              {line.discount > 0 && (
                <small>
                  Discount:{" "}
                  <span className="receipt-number">
                    {amount.format(line.discount)}
                  </span>
                </small>
              )}
            </li>
          ))}
        </ol>
        <div className="receipt-totals">
          <span>
            Net merchandise
            <strong className="receipt-number">
              {amount.format(sale.net)}
            </strong>
          </span>
          <span>
            Tax
            <strong className="receipt-number">
              {amount.format(sale.tax)}
            </strong>
          </span>
          <span className="receipt-total">
            Total
            <strong className="receipt-number">
              {amount.format(sale.total)}
            </strong>
          </span>
          {sale.payments.map((p) => (
            <span key={p.id}>
              {p.method.replace("_", " ")}
              <strong className="receipt-number">
                {amount.format(p.amount)}
              </strong>
            </span>
          ))}
          {sale.changeAmount > 0 && (
            <span>
              Cash change
              <strong className="receipt-number">
                {amount.format(sale.changeAmount)}
              </strong>
            </span>
          )}
        </div>
        <p className="receipt-thanks">Thank you for shopping with us.</p>
        <p className="receipt-footnote">
          Electronic tenders are recorded from an external terminal. This is not
          a certified fiscal invoice unless the required local integration has
          been added.
        </p>
      </div>
      <div className="form-actions no-print">
        <Field label="Receipt paper">
          <select
            value={paper}
            onChange={(event) =>
              setPaper(event.target.value === "58" ? "58" : "80")
            }
          >
            <option value="58">58 mm roll (48 mm content)</option>
            <option value="80">80 mm roll (72 mm content)</option>
          </select>
        </Field>
        <Button onClick={() => window.print()}>
          <Printer size={16} /> Print / save PDF
        </Button>
      </div>
      <p className="no-print receipt-print-help">
        Use your installed thermal-printer driver. Match the roll width in the
        print dialog, choose 100% scale, and disable headers, footers and
        margins. Paper selection here formats the receipt; it does not configure
        the printer or control its cutter or cash drawer.
      </p>
    </>
  );
}
