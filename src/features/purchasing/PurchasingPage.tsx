import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  PackagePlus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  UsersRound,
} from "lucide-react";
import { useWorkspace } from "../../app/WorkspaceContext";
import { api } from "../../shared/api/client";
import { ProductPicker } from "../../shared/components/ProductPicker";
import { SupplierPicker } from "../../shared/components/SupplierPicker";
import { useDebounced } from "../../shared/hooks/useDebounced";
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
import { dateTime, money, quantity } from "../../shared/lib/format";
import type {
  Page,
  Product,
  PurchaseOrder,
  Supplier,
} from "../../shared/types/api";
import { ReceiveStockForm } from "../inventory/ReceiveStockForm";

export default function PurchasingPage() {
  const { user, settings, notify } = useWorkspace();
  const [page, setPage] = useState(0),
    [supplierPage, setSupplierPage] = useState(0),
    [supplierSearch, setSupplierSearch] = useState(""),
    [tab, setTab] = useState("orders"),
    [creating, setCreating] = useState(false),
    [supplierForm, setSupplierForm] = useState(false),
    [selected, setSelected] = useState<PurchaseOrder | null>(null),
    [receiving, setReceiving] = useState<PurchaseOrder | null>(null);
  const supplierQuery = useDebounced(supplierSearch.trim());
  const orders = useQuery({
    queryKey: ["orders", page],
    queryFn: () =>
      api<Page<PurchaseOrder>>(`/api/purchasing/orders?page=${page}`),
  });
  const suppliers = useQuery({
    queryKey: ["suppliers", supplierQuery, supplierPage],
    queryFn: () =>
      api<Page<Supplier>>(
        `/api/purchasing/suppliers?q=${encodeURIComponent(supplierQuery)}&page=${supplierPage}&size=25`,
      ),
    enabled: tab === "suppliers",
  });
  const transition = useCommand<PurchaseOrder>(
    user.id,
    "purchase-transition",
    (result) => {
      notify(
        `Purchase ${result.reference} is now ${result.status.toLowerCase()}.`,
      );
      setSelected(null);
    },
  );
  return (
    <>
      <PageHeader
        title="Purchasing"
        description="From supplier to shelf, keep every delivery accounted for."
      >
        <Button variant="secondary" onClick={() => setSupplierForm(true)}>
          <UsersRound size={17} /> Add supplier
        </Button>
        <Button onClick={() => setCreating(true)}>
          <Plus size={17} /> Create purchase order
        </Button>
      </PageHeader>
      <CommandNotice command={transition} />
      <Card>
        <div className="tabs">
          <button
            className={tab === "orders" ? "active" : ""}
            onClick={() => setTab("orders")}
          >
            <ShoppingBag size={16} /> Purchase orders
          </button>
          <button
            className={tab === "suppliers" ? "active" : ""}
            onClick={() => setTab("suppliers")}
          >
            <Truck size={16} /> Suppliers
          </button>
        </div>
        <ErrorNotice
          error={tab === "orders" ? orders.error : suppliers.error}
        />
        {tab === "orders" && (
          <>
            {orders.isPending ? (
              <Loading />
            ) : orders.data?.items.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Supplier</th>
                      <th>Expected</th>
                      <th>Status</th>
                      <th className="number">Ordered value</th>
                      <th className="number">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.data.items.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <strong>{o.reference}</strong>
                          <small>
                            {dateTime(o.createdAt, settings.timeZone)}
                          </small>
                        </td>
                        <td>{o.supplier}</td>
                        <td>{o.expectedDate ?? "Not set"}</td>
                        <td>
                          <Badge
                            tone={
                              o.status === "RECEIVED"
                                ? "green"
                                : o.status === "PARTIAL"
                                  ? "amber"
                                  : ""
                            }
                          >
                            {o.status}
                          </Badge>
                        </td>
                        <td className="number">
                          {money(
                            o.lines.reduce(
                              (sum, l) => sum + l.quantity * l.unitCost,
                              0,
                            ),
                            settings.currency,
                          )}
                        </td>
                        <td>
                          <div className="row-actions">
                            <Button
                              variant="ghost"
                              onClick={() => setSelected(o)}
                            >
                              View <ArrowUpRight size={15} />
                            </Button>
                            {["ORDERED", "PARTIAL"].includes(o.status) && (
                              <Button
                                variant="secondary"
                                onClick={() => setReceiving(o)}
                              >
                                <PackagePlus size={16} /> Receive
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
                title="No purchase orders yet"
                text="Plan an order, send it to the supplier, and receive it fully or in parts."
              />
            )}
            {orders.data && <Pager {...orders.data} onPage={setPage} />}
          </>
        )}
        {tab === "suppliers" && (
          <>
            <div className="table-toolbar">
              <Field label="Search suppliers">
                <input
                  type="search"
                  maxLength={150}
                  placeholder="Name or contact details"
                  value={supplierSearch}
                  onChange={(event) => {
                    setSupplierSearch(event.target.value);
                    setSupplierPage(0);
                  }}
                />
              </Field>
              <span>25 suppliers per page</span>
            </div>
            {suppliers.isFetching && <Loading />}
            {suppliers.data?.items.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Supplier</th>
                      <th>Contact / reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suppliers.data.items.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <strong>{s.name}</strong>
                        </td>
                        <td>{s.contact || "No contact details"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              !suppliers.isPending &&
              !suppliers.error && (
                <Empty
                  title={
                    supplierSearch
                      ? "No matching suppliers"
                      : "Add your first supplier"
                  }
                  text="Search by name or contact, or add a new supplier."
                />
              )
            )}
            {suppliers.data && (
              <Pager {...suppliers.data} onPage={setSupplierPage} />
            )}
          </>
        )}
      </Card>
      <div className="notice info">
        Purchase orders do not add stock or record supplier payments. Only
        posted receiving updates quantity and weighted-average cost.
        Purchase-order totals are before any extra landed cost entered at
        receiving.
      </div>
      {creating && (
        <Modal
          title="Create purchase order"
          wide
          onClose={() => setCreating(false)}
        >
          <OrderForm onDone={() => setCreating(false)} />
        </Modal>
      )}
      {supplierForm && (
        <Modal title="Add supplier" onClose={() => setSupplierForm(false)}>
          <SupplierForm onDone={() => setSupplierForm(false)} />
        </Modal>
      )}
      {receiving && (
        <Modal
          title={`Receive ${receiving.reference}`}
          wide
          onClose={() => setReceiving(null)}
        >
          <ReceiveStockForm
            order={receiving}
            onDone={() => setReceiving(null)}
          />
        </Modal>
      )}
      {selected && (
        <Modal
          title={selected.reference}
          wide
          locked={transition.locked}
          onClose={() => setSelected(null)}
        >
          <CommandNotice command={transition} />
          <div className="detail-summary">
            <span>
              Supplier <strong>{selected.supplier}</strong>
            </span>
            <span>
              Status <Badge>{selected.status}</Badge>
            </span>
            <span>
              Expected <strong>{selected.expectedDate ?? "Not set"}</strong>
            </span>
          </div>
          <p>{selected.notes}</p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="number">Ordered</th>
                  <th className="number">Received</th>
                  <th className="number">Unit cost</th>
                </tr>
              </thead>
              <tbody>
                {selected.lines.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <strong>{l.name}</strong>
                      <small>{l.sku}</small>
                    </td>
                    <td className="number">{quantity(l.quantity)}</td>
                    <td className="number">{quantity(l.received)}</td>
                    <td className="number">
                      {money(l.unitCost, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="form-actions">
            {["DRAFT", "ORDERED"].includes(selected.status) && (
              <Button
                variant="danger"
                disabled={transition.locked}
                onClick={() =>
                  transition.run(`/api/purchasing/orders/${selected.id}/cancel`)
                }
              >
                Cancel unreceived order
              </Button>
            )}
            {selected.status === "DRAFT" && (
              <Button
                disabled={transition.locked}
                onClick={() =>
                  transition.run(`/api/purchasing/orders/${selected.id}/order`)
                }
              >
                Mark as ordered
              </Button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
function SupplierForm({ onDone }: { onDone: () => void }) {
  const { user, notify } = useWorkspace(),
    [name, setName] = useState(""),
    [contact, setContact] = useState("");
  const command = useCommand<Supplier>(user.id, "supplier-create", () => {
    notify("Supplier added.");
    onDone();
  });
  return (
    <>
      <CommandNotice command={command} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          command.run("/api/purchasing/suppliers", { name, contact });
        }}
      >
        <fieldset disabled={command.locked}>
          <Field label="Supplier name">
            <input
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Contact details / reference">
            <input
              maxLength={150}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
            />
          </Field>
          <div className="form-actions">
            <Button type="submit" busy={command.busy}>
              Add supplier
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
function OrderForm({ onDone }: { onDone: () => void }) {
  const { user, settings, notify } = useWorkspace(),
    [reference, setReference] = useState(""),
    [supplier, setSupplier] = useState<Supplier | null>(null),
    [date, setDate] = useState(""),
    [notes, setNotes] = useState("");
  const [lines, setLines] = useState<
    { productId: string; name: string; quantity: string; unitCost: string }[]
  >([]);
  const command = useCommand<PurchaseOrder>(
    user.id,
    "purchase-create",
    (result) => {
      notify(
        `Draft ${result.reference} created. Mark it ordered before receiving.`,
      );
      onDone();
    },
  );
  function add(p: Product) {
    if (!lines.some((l) => l.productId === p.id))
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
  return (
    <>
      <CommandNotice command={command} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          command.run("/api/purchasing/orders", {
            reference,
            supplierId: supplier?.id,
            expectedDate: date || null,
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
            <Field label="Unique order reference">
              <input
                required
                maxLength={50}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </Field>
            <SupplierPicker
              value={supplier}
              onChange={setSupplier}
              required
              disabled={command.locked}
            />
            <Field label="Expected delivery">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label="Notes">
              <input
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
          </div>
          <ProductPicker
            onPick={add}
            currency={settings.currency}
            disabled={command.locked}
          />
          <div className="form-lines">
            {lines.map((l, i) => (
              <div className="receive-line" key={l.productId}>
                <strong>{l.name}</strong>
                <Field label="Ordered quantity">
                  <input
                    required
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={l.quantity}
                    onChange={(e) =>
                      setLines(
                        lines.map((x, n) =>
                          n === i ? { ...x, quantity: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </Field>
                <Field label="Agreed buying cost">
                  <input
                    required
                    type="number"
                    min="0.000001"
                    step="0.000001"
                    value={l.unitCost}
                    onChange={(e) =>
                      setLines(
                        lines.map((x, n) =>
                          n === i ? { ...x, unitCost: e.target.value } : x,
                        ),
                      )
                    }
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
          <div className="form-actions">
            <Button
              type="submit"
              disabled={!lines.length || !supplier}
              busy={command.busy}
            >
              Save draft purchase order
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
