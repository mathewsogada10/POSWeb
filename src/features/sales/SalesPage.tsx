import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CornerDownLeft, Printer, Search } from "lucide-react";
import { useWorkspace } from "../../app/WorkspaceContext";
import { api } from "../../shared/api/client";
import {
  Badge,
  Button,
  Card,
  CommandNotice,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  PageHeader,
  Pager,
} from "../../shared/components/ui";
import { useCommand } from "../../shared/hooks/useCommand";
import { useDebounced } from "../../shared/hooks/useDebounced";
import { dateTime, manages, money, quantity } from "../../shared/lib/format";
import type {
  Page,
  ReturnReceipt,
  Sale,
  Tender,
  Till,
} from "../../shared/types/api";
import { TenderForm } from "../checkout/TenderForm";
import { Receipt } from "./Receipt";

export default function SalesPage() {
  const { user, settings } = useWorkspace(),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(0),
    [selected, setSelected] = useState<Sale | null>(null),
    [returning, setReturning] = useState<Sale | null>(null),
    q = useDebounced(query);
  const sales = useQuery({
    queryKey: ["sales", q, page],
    queryFn: () =>
      api<Page<Sale>>(`/api/sales?q=${encodeURIComponent(q)}&page=${page}`),
  });
  return (
    <>
      <PageHeader
        title="Sales & returns"
        description="A clear history of every receipt, with controlled correction paths."
      />
      <Card>
        <div className="table-toolbar">
          <div className="search-input">
            <Search size={17} />
            <input
              aria-label="Search receipt reference"
              value={query}
              placeholder="Search a receipt reference..."
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <Badge>
            {manages(user.role) || user.role === "AUDITOR"
              ? "All cashiers"
              : "Your sales only"}
          </Badge>
        </div>
        <ErrorNotice error={sales.error} />
        {sales.isPending ? (
          <Loading />
        ) : sales.data?.items.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Receipt</th>
                  <th>When / cashier</th>
                  <th>Items</th>
                  <th>Tender</th>
                  <th className="number">Total</th>
                  <th className="number">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sales.data.items.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.reference}</strong>
                      <small>{s.register}</small>
                    </td>
                    <td>
                      {dateTime(s.createdAt, settings.timeZone)}
                      <small>{s.cashier}</small>
                    </td>
                    <td>
                      {s.lines.length} products
                      {s.lines.some((l) => l.returnedQuantity > 0) && (
                        <small className="low-text">Has returns</small>
                      )}
                    </td>
                    <td>
                      {s.payments
                        .map((p) => p.method.replace("_", " "))
                        .join(" + ")}
                    </td>
                    <td className="number strong">
                      {money(s.total, s.currency)}
                    </td>
                    <td>
                      <div className="row-actions">
                        <Button variant="ghost" onClick={() => setSelected(s)}>
                          <Printer size={16} /> Receipt
                        </Button>
                        {manages(user.role) && (
                          <Button
                            variant="secondary"
                            disabled={s.lines.every(
                              (l) => l.returnedQuantity >= l.quantity,
                            )}
                            onClick={() => setReturning(s)}
                          >
                            <CornerDownLeft size={16} /> Return
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No completed sales"
            text="Complete checkout to create your first receipt."
          />
        )}
        {sales.data && <Pager {...sales.data} onPage={setPage} />}
      </Card>
      {selected && (
        <Modal
          title={`Receipt ${selected.reference}`}
          onClose={() => setSelected(null)}
        >
          <Receipt sale={selected} copy />
          <ReturnHistory saleId={selected.id} />
        </Modal>
      )}
      {returning && (
        <Modal
          title={`Return against ${returning.reference}`}
          wide
          onClose={() => setReturning(null)}
        >
          <ReturnForm sale={returning} onDone={() => setReturning(null)} />
        </Modal>
      )}
    </>
  );
}
function ReturnHistory({ saleId }: { saleId: string }) {
  const { settings } = useWorkspace(),
    returns = useQuery({
      queryKey: ["returns", saleId],
      queryFn: () => api<ReturnReceipt[]>(`/api/sales/${saleId}/returns`),
    });
  return (
    <div className="return-history no-print">
      <ErrorNotice error={returns.error} />
      {returns.data?.map((r) => (
        <div key={r.id}>
          <strong>
            {r.reference} · {money(r.total, settings.currency)}
          </strong>
          <small>
            {r.reason} · {dateTime(r.createdAt, settings.timeZone)}
          </small>
        </div>
      ))}
    </div>
  );
}
interface ReturnQuote {
  net: number;
  tax: number;
  total: number;
  availablePayments: { method: Tender; amount: number }[];
}
function ReturnForm({ sale, onDone }: { sale: Sale; onDone: () => void }) {
  const { user, settings, notify } = useWorkspace(),
    [reason, setReason] = useState(""),
    [selections, setSelections] = useState<
      Record<string, { quantity: string; restock: boolean }>
    >({});
  const lines = Object.entries(selections)
    .filter(([, v]) => Number(v.quantity) > 0)
    .map(([saleLineId, v]) => ({
      saleLineId,
      quantity: Number(v.quantity),
      restock: v.restock,
    }));
  const command = useCommand<ReturnReceipt>(user.id, "sale-return", (r) => {
    notify(
      `Return ${r.reference} recorded: ${money(r.total, settings.currency)}.`,
    );
    onDone();
  });
  const till = useQuery({
    queryKey: ["current-till"],
    queryFn: () => api<Till | null>("/api/tills/current"),
  });
  const quote = useQuery({
    queryKey: ["return-quote", sale.id, lines],
    queryFn: () =>
      api<ReturnQuote>(`/api/sales/${sale.id}/return-quote`, {
        method: "POST",
        body: { lines },
      }),
    enabled: lines.length > 0 && !command.locked,
    staleTime: 0,
  });
  return (
    <>
      <CommandNotice command={command} />
      <ErrorNotice error={till.error || quote.error} />
      {!till.data && (
        <div className="notice warning">
          Open your own till before recording a return or refund.
        </div>
      )}
      <fieldset disabled={command.locked}>
        <Field label="Return reason">
          <textarea
            required
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th className="number">Eligible</th>
                <th>Return quantity</th>
                <th>Condition</th>
              </tr>
            </thead>
            <tbody>
              {sale.lines
                .filter((l) => l.returnedQuantity < l.quantity)
                .map((l) => {
                  const s = selections[l.id] ?? {
                    quantity: "0",
                    restock: true,
                  };
                  return (
                    <tr key={l.id}>
                      <td>
                        <strong>{l.name}</strong>
                        <small>{l.sku}</small>
                      </td>
                      <td className="number">
                        {quantity(l.quantity - l.returnedQuantity)}
                      </td>
                      <td>
                        <input
                          aria-label={`Return quantity for ${l.name}`}
                          type="number"
                          min="0"
                          max={l.quantity - l.returnedQuantity}
                          step="0.001"
                          value={s.quantity}
                          onChange={(e) =>
                            setSelections({
                              ...selections,
                              [l.id]: { ...s, quantity: e.target.value },
                            })
                          }
                        />
                      </td>
                      <td>
                        <select
                          value={s.restock ? "sellable" : "damaged"}
                          onChange={(e) =>
                            setSelections({
                              ...selections,
                              [l.id]: {
                                ...s,
                                restock: e.target.value === "sellable",
                              },
                            })
                          }
                        >
                          <option value="sellable">Sellable · restock</option>
                          <option value="damaged">Damaged · write off</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </fieldset>
      {quote.data && !quote.error && lines.length > 0 && (
        <TenderForm
          key={`${quote.data.total}-${quote.data.availablePayments.map((p) => p.amount).join("-")}`}
          total={quote.data.total}
          currency={settings.currency}
          refund
          allowed={quote.data.availablePayments}
          disabled={
            command.locked ||
            !till.data ||
            !reason.trim() ||
            quote.isFetching ||
            quote.data.total <= 0
          }
          busy={command.busy}
          onSubmit={(payments) =>
            command.run(`/api/sales/${sale.id}/returns`, {
              tillId: till.data!.id,
              reason,
              lines,
              payments,
            })
          }
        />
      )}
      <div className="notice info">
        The server allocates original discounts and taxes and reverses the
        original cost. Damaged goods are written off, not returned to sellable
        stock. An exchange currently requires a documented return followed by a
        separate new sale.
      </div>
    </>
  );
}
