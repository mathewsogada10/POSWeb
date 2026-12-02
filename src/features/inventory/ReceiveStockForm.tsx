import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useWorkspace } from "../../app/WorkspaceContext";
import { ProductPicker } from "../../shared/components/ProductPicker";
import { SupplierPicker } from "../../shared/components/SupplierPicker";
import { Button, CommandNotice, Field } from "../../shared/components/ui";
import { useCommand } from "../../shared/hooks/useCommand";
import type { Product, PurchaseOrder, Supplier } from "../../shared/types/api";

interface Line {
  productId: string;
  name: string;
  quantity: string;
  unitCost: string;
}
export function ReceiveStockForm({
  product,
  order,
  onDone,
}: {
  product?: Product;
  order?: PurchaseOrder;
  onDone: () => void;
}) {
  const { user, settings, notify } = useWorkspace();
  const [reference, setReference] = useState(""),
    [supplier, setSupplier] = useState<Supplier | null>(null),
    [landedCost, setLandedCost] = useState("0"),
    [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Line[]>(
    order
      ? order.lines
          .filter((l) => l.received < l.quantity)
          .map((l) => ({
            productId: l.productId,
            name: l.name,
            quantity: String(l.quantity - l.received),
            unitCost: String(l.unitCost),
          }))
      : product
        ? [
            {
              productId: product.id,
              name: product.name,
              quantity: "1",
              unitCost: product.averageCost ? String(product.averageCost) : "",
            },
          ]
        : [],
  );
  const command = useCommand<{ reference: string }>(
    user.id,
    "stock-receive",
    (result) => {
      notify(`Receipt ${result.reference} posted. Stock and costs updated.`);
      onDone();
    },
  );
  function add(p: Product) {
    if (lines.some((l) => l.productId === p.id)) return;
    setLines([
      ...lines,
      {
        productId: p.id,
        name: p.name,
        quantity: "1",
        unitCost: p.averageCost ? String(p.averageCost) : "",
      },
    ]);
  }
  function update(i: number, key: "quantity" | "unitCost", value: string) {
    setLines(lines.map((l, n) => (n === i ? { ...l, [key]: value } : l)));
  }
  return (
    <>
      <CommandNotice command={command} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          command.run("/api/inventory/receipts", {
            reference,
            supplierId: order?.supplierId ?? supplier?.id ?? null,
            purchaseOrderId: order?.id ?? null,
            landedCost: Number(landedCost),
            notes,
            lines: lines.map((l) => ({
              productId: l.productId,
              quantity: Number(l.quantity),
              unitCost: Number(l.unitCost),
            })),
          });
        }}
      >
        <fieldset disabled={command.locked}>
          <div className="form-grid">
            <Field label="Unique supplier delivery / receipt reference">
              <input
                required
                maxLength={80}
                placeholder="e.g. INV-2048"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </Field>
            {order ? (
              <Field label="Supplier">
                <input value={order.supplier} readOnly />
              </Field>
            ) : (
              <SupplierPicker
                value={supplier}
                onChange={setSupplier}
                disabled={command.locked}
              />
            )}
          </div>
          {order && (
            <div className="notice info">
              Receiving against {order.reference}. Reduce quantities for a
              partial delivery; over-receiving is blocked.
            </div>
          )}
          {!order && (
            <ProductPicker
              currency={settings.currency}
              onPick={add}
              disabled={command.locked}
            />
          )}
          <div className="form-lines">
            {lines.map((l, i) => (
              <div className="receive-line" key={l.productId}>
                <strong>{l.name}</strong>
                <Field label="Quantity">
                  <input
                    required
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={l.quantity}
                    onChange={(e) => update(i, "quantity", e.target.value)}
                  />
                </Field>
                <Field label="Actual unit buying cost">
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.000001"
                    value={l.unitCost}
                    onChange={(e) => update(i, "unitCost", e.target.value)}
                  />
                </Field>
                <Button
                  variant="ghost"
                  type="button"
                  aria-label={`Remove ${l.name}`}
                  onClick={() => setLines(lines.filter((_, n) => n !== i))}
                >
                  <Trash2 size={17} />
                </Button>
              </div>
            ))}
          </div>
          <div className="form-grid">
            <Field
              label="Freight / additional landed cost"
              hint="Allocated across lines by purchase value."
            >
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={landedCost}
                onChange={(e) => setLandedCost(e.target.value)}
              />
            </Field>
            <Field label="Notes / source document details">
              <input
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
          </div>
          <div className="notice info">
            Unit costs must be actual net buying costs, after supplier
            discounts. Exclude recoverable tax. Include nonrecoverable costs
            explicitly. This action posts inventory; it does not pay the
            supplier.
          </div>
          <div className="form-actions">
            <Button type="submit" disabled={!lines.length} busy={command.busy}>
              <Plus size={16} /> Post receipt
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
