import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Field } from "../../shared/components/ui";
import { money } from "../../shared/lib/format";
import type { Tender, TenderInput } from "../../shared/types/api";

export function TenderForm({
  total,
  currency,
  onSubmit,
  disabled,
  busy,
  refund = false,
  discount = false,
  allowed,
}: {
  total: number;
  currency: string;
  onSubmit: (payments: TenderInput[], reason: string) => void;
  disabled: boolean;
  busy: boolean;
  refund?: boolean;
  discount?: boolean;
  allowed?: { method: Tender; amount: number }[];
}) {
  const methods: Tender[] = allowed
    ? allowed.filter((p) => p.amount > 0).map((p) => p.method)
    : ["CASH", "CARD", "MOBILE_MONEY"];
  const [payments, setPayments] = useState([
      {
        method: methods[0] ?? "CASH",
        amount: total.toFixed(2),
        externalReference: "",
        confirmed: false,
      },
    ]),
    [reason, setReason] = useState("");
  function update(i: number, values: Partial<(typeof payments)[number]>) {
    setPayments(payments.map((p, n) => (n === i ? { ...p, ...values } : p)));
  }
  const offered = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(
          payments.map((p) => ({
            method: p.method,
            amount: Number(p.amount),
            externalReference: p.externalReference || null,
            confirmed: p.method === "CASH" || p.confirmed,
          })),
          reason,
        );
      }}
    >
      <fieldset disabled={disabled}>
        <div className="payment-due">
          <small>{refund ? "REFUND DUE" : "TOTAL DUE"}</small>
          <strong>{money(total, currency)}</strong>
        </div>
        {payments.map((p, i) => (
          <div className="payment-line" key={i}>
            <div className="form-grid">
              <Field label="Payment method">
                <select
                  value={p.method}
                  onChange={(e) =>
                    update(i, {
                      method: e.target.value as Tender,
                      externalReference: "",
                      confirmed: false,
                    })
                  }
                >
                  {methods
                    .filter(
                      (m) =>
                        m === p.method || !payments.some((x) => x.method === m),
                    )
                    .map((m) => (
                      <option key={m} value={m}>
                        {m === "CASH"
                          ? "Cash"
                          : m === "CARD"
                            ? "Card · external terminal"
                            : "Mobile money · external provider"}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Amount">
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={p.amount}
                  onChange={(e) => update(i, { amount: e.target.value })}
                />
              </Field>
            </div>
            {p.method !== "CASH" && (
              <>
                <Field
                  label={`Unique external ${refund ? "refund" : "transaction"} reference`}
                >
                  <input
                    required
                    maxLength={100}
                    value={p.externalReference}
                    onChange={(e) =>
                      update(i, { externalReference: e.target.value })
                    }
                  />
                </Field>
                <label className="check-field">
                  <input
                    type="checkbox"
                    required
                    checked={p.confirmed}
                    onChange={(e) => update(i, { confirmed: e.target.checked })}
                  />{" "}
                  I verified this {refund ? "refund" : "payment"} on the
                  external terminal/provider.
                </label>
              </>
            )}
            {payments.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setPayments(payments.filter((_, n) => n !== i))}
              >
                <Trash2 size={15} /> Remove tender
              </Button>
            )}
          </div>
        ))}
        {payments.length < methods.length && (
          <Button
            variant="secondary"
            type="button"
            onClick={() => {
              const method = methods.find(
                (m) => !payments.some((p) => p.method === m),
              );
              if (method)
                setPayments([
                  ...payments,
                  {
                    method,
                    amount: Math.max(0.01, total - offered).toFixed(2),
                    externalReference: "",
                    confirmed: false,
                  },
                ]);
            }}
          >
            <Plus size={16} /> Split payment
          </Button>
        )}
        {discount && (
          <Field label="Manager discount reason">
            <textarea
              required
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        )}
        <div className="payment-summary">
          <span>
            {refund
              ? "Total entered"
              : offered >= total
                ? "Estimated cash change"
                : "Still due"}
            <strong>
              {money(refund ? offered : Math.abs(offered - total), currency)}
            </strong>
          </span>
        </div>
        <div className="notice info">
          {refund
            ? "Refunds must use the original remaining tender types. "
            : "Only cash may be overpaid to receive change. "}
          Electronic transactions are recorded, not processed by this app.
          Verify them externally before proceeding.
        </div>
        <div className="form-actions">
          <Button type="submit" busy={busy}>
            {refund ? "Record refund & return" : "Complete sale"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
