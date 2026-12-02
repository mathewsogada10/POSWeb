import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ClipboardCheck,
  Download,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  Upload,
  TriangleAlert,
} from "lucide-react";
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
import { productsFromCsv } from "../../shared/lib/csv";
import { dateTime, manages, money, quantity } from "../../shared/lib/format";
import type {
  Page,
  Product,
  StockCount,
  StockMovement,
} from "../../shared/types/api";
import { ProductForm } from "./ProductForm";
import { ReceiveStockForm } from "./ReceiveStockForm";

export default function InventoryPage() {
  const { user, settings, notify } = useWorkspace();
  const manager = manages(user.role);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [low, setLow] = useState(false);
  const [inactive, setInactive] = useState(false);
  const [tab, setTab] = useState("products");
  const [editor, setEditor] = useState<Product | "new" | null>(null);
  const [receiving, setReceiving] = useState<Product | "new" | null>(null);
  const [counting, setCounting] = useState<Product | null>(null);
  const [writeoff, setWriteoff] = useState<Product | null>(null);
  const [importError, setImportError] = useState<Error | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const q = useDebounced(query);
  const products = useQuery({
    queryKey: ["products", q, low, inactive, page],
    queryFn: () =>
      api<Page<Product>>(
        `/api/products?q=${encodeURIComponent(q)}&low=${low}&inactive=${inactive}&page=${page}`,
      ),
    enabled: tab === "products",
  });
  const ledger = useQuery({
    queryKey: ["movements", page],
    queryFn: () =>
      api<Page<StockMovement>>(`/api/inventory/movements?page=${page}`),
    enabled: tab === "ledger",
  });
  const counts = useQuery({
    queryKey: ["counts", page],
    queryFn: () => api<Page<StockCount>>(`/api/inventory/counts?page=${page}`),
    enabled: tab === "counts",
  });
  const approval = useCommand<StockCount>(user.id, "count-approve", () =>
    notify("Stock count approved and variance posted."),
  );
  const importer = useCommand<{ imported: number }>(
    user.id,
    "catalog-import",
    (result) =>
      notify(
        `${result.imported} products imported. Receive costed stock separately.`,
      ),
  );
  const current =
    tab === "products"
      ? products.data
      : tab === "ledger"
        ? ledger.data
        : counts.data;

  return (
    <>
      <PageHeader
        title="Inventory"
        description="Know what's on the shelf, what it costs, and when to restock."
      >
        {manager && (
          <>
            <input
              ref={file}
              type="file"
              accept=".csv,text/csv"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setImportError(null);
                if (f.size > 1_000_000) {
                  setImportError(
                    new Error("CSV files must be smaller than 1 MB."),
                  );
                  return;
                }
                void f
                  .text()
                  .then((text) =>
                    importer.run("/api/products/import", {
                      products: productsFromCsv(text),
                    }),
                  )
                  .catch((error: Error) => setImportError(error));
                e.target.value = "";
              }}
            />
            <Button
              variant="secondary"
              disabled={importer.locked}
              onClick={() => file.current?.click()}
            >
              <Upload size={16} /> Import CSV
            </Button>
            <Button onClick={() => setEditor("new")}>
              <Plus size={17} /> Add product
            </Button>
          </>
        )}
        <Button variant="secondary" onClick={() => setReceiving("new")}>
          <PackagePlus size={17} /> Receive stock
        </Button>
      </PageHeader>
      <ErrorNotice error={importError} />
      <CommandNotice command={importer} />
      <CommandNotice command={approval} />
      <Card>
        <div className="tabs">
          {[
            ["products", "Product catalog"],
            ["ledger", "Stock movement ledger"],
            ["counts", "Stock counts"],
          ].map(([value, label]) => (
            <button
              key={value}
              className={tab === value ? "active" : ""}
              onClick={() => {
                setTab(value);
                setPage(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === "products" && (
          <>
            <div className="table-toolbar">
              <div className="search-input">
                <Search size={17} />
                <input
                  placeholder="Search name, SKU or barcode"
                  aria-label="Search inventory"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(0);
                  }}
                />
              </div>
              <label className="check-field">
                <input
                  type="checkbox"
                  checked={low}
                  onChange={(e) => {
                    setLow(e.target.checked);
                    setPage(0);
                  }}
                />{" "}
                Low stock only
              </label>
              <label className="check-field">
                <input
                  type="checkbox"
                  checked={inactive}
                  onChange={(e) => {
                    setInactive(e.target.checked);
                    setPage(0);
                  }}
                />{" "}
                Include archived
              </label>
            </div>
            <ErrorNotice error={products.error} />
            {products.isPending ? (
              <Loading />
            ) : products.data?.items.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Product / SKU</th>
                      <th>Category</th>
                      <th className="number">Selling price</th>
                      <th className="number">Avg. cost</th>
                      <th className="number">On hand</th>
                      <th>Status</th>
                      <th className="number">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.data.items.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <div className="product-cell">
                            <span
                              className={`product-avatar cat-${p.category.length % 4}`}
                            >
                              {p.name.slice(0, 1)}
                            </span>
                            <div>
                              <strong>{p.name}</strong>
                              <small>
                                {p.sku} · {p.unit}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td>{p.category}</td>
                        <td className="number">
                          {money(p.sellingPrice, settings.currency)}
                        </td>
                        <td className="number">
                          {money(p.averageCost, settings.currency)}
                        </td>
                        <td className="number strong">
                          {quantity(p.quantity)}
                        </td>
                        <td>
                          <Badge
                            tone={
                              !p.active
                                ? ""
                                : p.quantity <= p.reorderLevel
                                  ? "amber"
                                  : "green"
                            }
                          >
                            {!p.active
                              ? "Archived"
                              : p.quantity === 0
                                ? "Out of stock"
                                : p.quantity <= p.reorderLevel
                                  ? "Low stock"
                                  : "In stock"}
                          </Badge>
                        </td>
                        <td>
                          <div className="row-actions">
                            <Button
                              variant="ghost"
                              aria-label={`Receive ${p.name}`}
                              onClick={() => setReceiving(p)}
                              disabled={!p.active}
                            >
                              <PackagePlus size={17} />
                            </Button>
                            <Button
                              variant="ghost"
                              aria-label={`Count ${p.name}`}
                              onClick={() => setCounting(p)}
                            >
                              <ClipboardCheck size={17} />
                            </Button>
                            {manager && (
                              <>
                                <Button
                                  variant="ghost"
                                  aria-label={`Edit ${p.name}`}
                                  onClick={() => setEditor(p)}
                                >
                                  <Pencil size={16} />
                                </Button>
                                <Button
                                  variant="ghost"
                                  aria-label={`Write off ${p.name}`}
                                  disabled={p.quantity <= 0}
                                  onClick={() => setWriteoff(p)}
                                >
                                  <TriangleAlert size={16} />
                                </Button>
                              </>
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
                title="No matching products"
                text="Add a product or import a CSV catalog, then receive stock with its buying cost."
              />
            )}
          </>
        )}
        {tab === "ledger" && (
          <>
            <div className="card-heading">
              <div>
                <h2>Every movement has a reason</h2>
                <p>
                  Posted receipts, sales, returns, write-offs and count
                  adjustments cannot be edited.
                </p>
              </div>
            </div>
            <ErrorNotice error={ledger.error} />
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>When / actor</th>
                    <th>Product</th>
                    <th>Type / reference</th>
                    <th className="number">Quantity</th>
                    <th className="number">Value change</th>
                    <th className="number">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.data?.items.map((m) => (
                    <tr key={m.id}>
                      <td>
                        {dateTime(m.createdAt, settings.timeZone)}
                        <small>{m.actor}</small>
                      </td>
                      <td>
                        <strong>{m.name}</strong>
                        <small>{m.sku}</small>
                      </td>
                      <td>
                        <Badge>{m.type.replaceAll("_", " ")}</Badge>
                        <small>
                          {m.reference} · {m.notes}
                        </small>
                      </td>
                      <td
                        className={`number ${m.quantity > 0 ? "positive" : ""}`}
                      >
                        {m.quantity > 0 ? "+" : ""}
                        {quantity(m.quantity)}
                      </td>
                      <td className="number">
                        {money(m.valueChange, settings.currency)}
                      </td>
                      <td className="number strong">
                        {quantity(m.balanceAfter)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {ledger.data && !ledger.data.items.length && (
              <Empty title="No stock movements yet" />
            )}
          </>
        )}
        {tab === "counts" && (
          <>
            <div className="card-heading">
              <div>
                <h2>Count, review, reconcile</h2>
                <p>
                  Create a count from a product row. If stock moves before
                  approval, recount instead of overwriting it.
                </p>
              </div>
            </div>
            <ErrorNotice error={counts.error} />
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Count / reason</th>
                    <th>Product</th>
                    <th className="number">Expected</th>
                    <th className="number">Counted</th>
                    <th>Review</th>
                  </tr>
                </thead>
                <tbody>
                  {counts.data?.items.flatMap((c) =>
                    c.lines.map((l, i) => (
                      <tr key={`${c.id}-${l.productId}`}>
                        <td>
                          {i === 0 && (
                            <>
                              <strong>{c.reference}</strong>
                              <small>
                                {c.countedBy} · {c.reason}
                              </small>
                            </>
                          )}
                        </td>
                        <td>{l.name}</td>
                        <td className="number">{quantity(l.expected)}</td>
                        <td className="number">{quantity(l.counted)}</td>
                        <td>
                          {c.approvedAt ? (
                            <Badge tone="green">
                              Approved by {c.approvedBy}
                            </Badge>
                          ) : manager && i === 0 ? (
                            <Button
                              variant="secondary"
                              disabled={approval.locked}
                              onClick={() =>
                                approval.run(
                                  `/api/inventory/counts/${c.id}/approve`,
                                )
                              }
                            >
                              Approve variance
                            </Button>
                          ) : (
                            <Badge tone="amber">Pending review</Badge>
                          )}
                        </td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
            {counts.data && !counts.data.items.length && (
              <Empty
                title="No counts yet"
                text="Use the count action on a product to capture a physical count."
              />
            )}
          </>
        )}
        {current && <Pager {...current} onPage={setPage} />}
      </Card>
      {tab === "products" && (
        <p className="helper-text">
          <Download size={15} /> CSV headers:
          sku,name,category,unit,barcodes,sellingPrice,taxRate,reorderLevel.
          Separate barcode aliases with |. Import is atomic, up to 500 new
          products; it never creates uncosted stock.
        </p>
      )}
      {editor && (
        <Modal
          title={editor === "new" ? "Add a product" : "Edit product"}
          onClose={() => setEditor(null)}
          wide
        >
          <ProductForm
            product={editor === "new" ? null : editor}
            onDone={() => setEditor(null)}
          />
        </Modal>
      )}
      {receiving && (
        <Modal
          title="Receive costed stock"
          onClose={() => setReceiving(null)}
          wide
        >
          <ReceiveStockForm
            product={receiving === "new" ? undefined : receiving}
            onDone={() => setReceiving(null)}
          />
        </Modal>
      )}
      {counting && (
        <Modal
          title={`Count ${counting.name}`}
          onClose={() => setCounting(null)}
        >
          <CountForm product={counting} onDone={() => setCounting(null)} />
        </Modal>
      )}
      {writeoff && (
        <Modal
          title={`Write off ${writeoff.name}`}
          onClose={() => setWriteoff(null)}
        >
          <WriteoffForm product={writeoff} onDone={() => setWriteoff(null)} />
        </Modal>
      )}
    </>
  );
}
function CountForm({
  product,
  onDone,
}: {
  product: Product;
  onDone: () => void;
}) {
  const { user, notify } = useWorkspace();
  const [count, setCount] = useState(""),
    [reason, setReason] = useState(""),
    [reference, setReference] = useState("");
  const command = useCommand<StockCount>(user.id, "stock-count", () => {
    notify(
      "Physical count captured. A manager must review and approve the variance.",
    );
    onDone();
  });
  return (
    <>
      <CommandNotice command={command} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          command.run("/api/inventory/counts", {
            reference,
            reason,
            lines: [
              {
                productId: product.id,
                counted: Number(count),
                version: product.version,
              },
            ],
          });
        }}
      >
        <fieldset disabled={command.locked}>
          <Field label="Count reference">
            <input
              required
              maxLength={100}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </Field>
          <Field
            label="Physical quantity counted"
            hint="Count the actual shelf quantity. Any intervening stock change invalidates this snapshot."
          >
            <input
              required
              type="number"
              min="0"
              step="0.001"
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </Field>
          <Field label="Reason / count notes">
            <textarea
              required
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <div className="form-actions">
            <Button type="submit" busy={command.busy}>
              Submit for review
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
function WriteoffForm({
  product,
  onDone,
}: {
  product: Product;
  onDone: () => void;
}) {
  const { user, notify } = useWorkspace();
  const [amount, setAmount] = useState(""),
    [reason, setReason] = useState(""),
    [type, setType] = useState("DAMAGE");
  const command = useCommand<StockMovement>(user.id, "stock-writeoff", () => {
    notify("Stock write-off posted with its cost and audit trail.");
    onDone();
  });
  return (
    <>
      <CommandNotice command={command} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          command.run("/api/inventory/adjustments", {
            productId: product.id,
            quantity: Number(amount),
            reason,
            type,
          });
        }}
      >
        <fieldset disabled={command.locked}>
          <Field label="Reason category">
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="DAMAGE">Damage</option>
              <option value="LOSS">Loss / theft</option>
              <option value="INTERNAL_USE">Internal use</option>
            </select>
          </Field>
          <Field
            label={`Quantity to remove (up to ${quantity(product.quantity)})`}
          >
            <input
              required
              type="number"
              min="0.001"
              max={product.quantity}
              step="0.001"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label="Explain this write-off">
            <textarea
              required
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <div className="form-actions">
            <Button variant="danger" type="submit" busy={command.busy}>
              Post write-off
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
