import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Minus,
  Plus,
  ScanBarcode,
  Search,
  ShoppingCart,
  Trash2,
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
  Loading,
  Modal,
  PageHeader,
  Pager,
} from "../../shared/components/ui";
import { useCommand } from "../../shared/hooks/useCommand";
import { useDebounced } from "../../shared/hooks/useDebounced";
import { usePersistentState } from "../../shared/hooks/usePersistentState";
import { manages, money, quantity } from "../../shared/lib/format";
import type { Page, Product, Quote, Sale, Till } from "../../shared/types/api";
import { Receipt } from "../sales/Receipt";
import { TenderForm } from "./TenderForm";

interface Entry {
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  discount: number;
}
interface Held {
  id: string;
  label: string;
  lines: Entry[];
}
function validCart(value: unknown): value is Entry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (x) =>
        typeof x === "object" &&
        x !== null &&
        typeof x.productId === "string" &&
        typeof x.name === "string" &&
        typeof x.sku === "string" &&
        typeof x.quantity === "number" &&
        x.quantity > 0 &&
        typeof x.discount === "number" &&
        x.discount >= 0,
    )
  );
}
function validHeld(value: unknown): value is Held[] {
  return (
    Array.isArray(value) &&
    value.every(
      (x) =>
        typeof x === "object" &&
        x !== null &&
        typeof x.id === "string" &&
        typeof x.label === "string" &&
        validCart(x.lines),
    )
  );
}

export default function CheckoutPage() {
  const { user, settings, notify } = useWorkspace();
  const [query, setQuery] = useState(""),
    [page, setPage] = useState(0),
    [payment, setPayment] = useState(false),
    [receipt, setReceipt] = useState<Sale | null>(null),
    [scanError, setScanError] = useState<Error | null>(null);
  const [cart, setCart] = usePersistentState<Entry[]>(
      `pos.cart.${user.id}`,
      [],
      validCart,
    ),
    [held, setHeld] = usePersistentState<Held[]>(
      `pos.held.${user.id}`,
      [],
      validHeld,
    );
  const q = useDebounced(query),
    lines = cart.map(({ productId, quantity, discount }) => ({
      productId,
      quantity,
      discount,
    }));
  const command = useCommand<Sale>(user.id, "checkout", (sale) => {
    setCart([]);
    setPayment(false);
    setReceipt(sale);
    notify(
      `Sale ${sale.reference} completed. Change: ${money(sale.changeAmount, settings.currency)}.`,
    );
  });
  const products = useQuery({
    queryKey: ["checkout-products", q, page],
    queryFn: () =>
      api<Page<Product>>(
        `/api/products?q=${encodeURIComponent(q)}&size=12&page=${page}`,
      ),
  });
  const till = useQuery({
    queryKey: ["current-till"],
    queryFn: () => api<Till | null>("/api/tills/current"),
  });
  const quote = useQuery({
    queryKey: ["quote", lines],
    queryFn: () =>
      api<Quote>("/api/sales/quote", { method: "POST", body: { lines } }),
    enabled: cart.length > 0 && !command.locked,
    staleTime: 0,
  });
  function add(p: Product) {
    if (command.locked) return;
    setScanError(null);
    setCart((previous) => {
      const old = previous.find((l) => l.productId === p.id);
      return old
        ? previous.map((l) =>
            l.productId === p.id
              ? { ...l, quantity: Math.round((l.quantity + 1) * 1000) / 1000 }
              : l,
          )
        : [
            ...previous,
            {
              productId: p.id,
              name: p.name,
              sku: p.sku,
              quantity: 1,
              discount: 0,
            },
          ];
    });
  }
  function update(id: string, amount: number) {
    if (amount <= 0) setCart(cart.filter((l) => l.productId !== id));
    else
      setCart(
        cart.map((l) =>
          l.productId === id
            ? { ...l, quantity: Math.round(amount * 1000) / 1000 }
            : l,
        ),
      );
  }
  async function scan() {
    try {
      const exact = await api<Product>(
        `/api/products/lookup?code=${encodeURIComponent(query.trim())}`,
      );
      add(exact);
      setQuery("");
      setPage(0);
    } catch (e) {
      setScanError(e instanceof Error ? e : new Error("Scan failed."));
    }
  }
  const validQuote =
    cart.length > 0 && quote.data && !quote.isFetching && !quote.error;
  return (
    <>
      <PageHeader
        title="Point of sale"
        description="A smoother checkout, one scan at a time."
      >
        <Badge tone={till.data ? "green" : "amber"}>
          {till.data ? `${till.data.register} · till open` : "No open till"}
        </Badge>
        <Link className="button secondary" to="/till">
          Manage till <ArrowRight size={16} />
        </Link>
      </PageHeader>
      <CommandNotice command={command} />
      <ErrorNotice error={till.error} />
      {!till.data && !till.isPending && (
        <div className="notice warning">
          Open a till with its opening float before completing a sale.{" "}
          <Link to="/till">Open till</Link>
        </div>
      )}
      <div className="checkout-layout">
        <div>
          <Card>
            <div className="table-toolbar">
              <form
                className="search-input checkout-search"
                onSubmit={(e) => {
                  e.preventDefault();
                  void scan();
                }}
              >
                <Search size={19} />
                <input
                  autoFocus
                  aria-label="Search or scan a product"
                  disabled={command.locked}
                  placeholder="Scan a barcode, or search by name / SKU..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(0);
                  }}
                />
                <Button
                  variant="ghost"
                  type="submit"
                  aria-label="Add exact scanned item"
                  disabled={command.locked || !query}
                >
                  <ScanBarcode size={20} />
                </Button>
              </form>
            </div>
            <ErrorNotice error={scanError || products.error} />
            {products.isPending ? (
              <Loading />
            ) : products.data?.items.length ? (
              <div className="product-grid">
                {products.data.items.map((p) => (
                  <button
                    className="product-tile"
                    key={p.id}
                    disabled={p.quantity <= 0 || command.locked}
                    onClick={() => add(p)}
                  >
                    <div
                      className={`product-tile-art cat-${p.category.length % 4}`}
                    >
                      <span>{p.name.slice(0, 1)}</span>
                      <span className="tile-add">
                        <Plus size={18} />
                      </span>
                    </div>
                    <span className="tile-category">{p.category}</span>
                    <strong>{p.name}</strong>
                    <small>{p.sku}</small>
                    <div className="tile-bottom">
                      <strong>
                        {money(p.sellingPrice, settings.currency)}
                      </strong>
                      <small
                        className={
                          p.quantity <= p.reorderLevel ? "low-text" : ""
                        }
                      >
                        {quantity(p.quantity)} left
                      </small>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <Empty
                title="No matching products"
                text="Try a different search or receive stock from Inventory."
              />
            )}
            {products.data && (
              <>
                <p className="catalog-page-note">
                  12 products per page. Search the full catalog by name, SKU,
                  barcode or item ID; press Enter for an exact code match.
                </p>
                <Pager {...products.data} onPage={setPage} />
              </>
            )}
          </Card>
          {held.length > 0 && (
            <Card className="held-card">
              <div className="card-heading">
                <div>
                  <h2>Held carts</h2>
                  <p>
                    Saved on this browser for your account, without reserving
                    stock.
                  </p>
                </div>
                <Clock3 size={18} />
              </div>
              {held.map((h) => (
                <div className="held-row" key={h.id}>
                  <span>
                    <strong>{h.label}</strong>
                    <small>{h.lines.length} products</small>
                  </span>
                  <Button
                    variant="secondary"
                    disabled={!!cart.length || command.locked}
                    onClick={() => {
                      setCart(h.lines);
                      setHeld(held.filter((x) => x.id !== h.id));
                      notify(
                        "Cart resumed. Current prices and stock will be checked.",
                      );
                    }}
                  >
                    Resume
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label={`Delete ${h.label}`}
                    disabled={command.locked}
                    onClick={() => setHeld(held.filter((x) => x.id !== h.id))}
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              ))}
            </Card>
          )}
        </div>
        <Card className="cart-panel">
          <div className="card-heading">
            <div>
              <h2>
                Current cart <Badge>{cart.length}</Badge>
              </h2>
              <p>Walk-in customer · tax-exclusive prices</p>
            </div>
            <ShoppingCart size={21} />
          </div>
          {cart.length ? (
            <>
              <div className="cart-lines">
                {cart.map((l) => {
                  const quoted = quote.data?.lines.find(
                    (x) => x.productId === l.productId,
                  );
                  return (
                    <div className="cart-line" key={l.productId}>
                      <div className="cart-line-top">
                        <div>
                          <strong>{l.name}</strong>
                          <small>{l.sku}</small>
                        </div>
                        <button
                          className="icon-button"
                          aria-label={`Remove ${l.name} from cart`}
                          disabled={command.locked}
                          onClick={() =>
                            setCart(
                              cart.filter((x) => x.productId !== l.productId),
                            )
                          }
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                      <div className="cart-line-bottom">
                        <div className="quantity-control">
                          <button
                            aria-label={`Decrease ${l.name}`}
                            disabled={command.locked}
                            onClick={() => update(l.productId, l.quantity - 1)}
                          >
                            <Minus size={13} />
                          </button>
                          <input
                            aria-label={`Quantity for ${l.name}`}
                            type="number"
                            min="0.001"
                            step="0.001"
                            value={l.quantity}
                            disabled={command.locked}
                            onChange={(e) => {
                              if (e.target.value)
                                update(l.productId, Number(e.target.value));
                            }}
                          />
                          <button
                            aria-label={`Increase ${l.name}`}
                            disabled={command.locked}
                            onClick={() => update(l.productId, l.quantity + 1)}
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                        <strong>
                          {quoted
                            ? money(quoted.total, settings.currency)
                            : "--"}
                        </strong>
                      </div>
                      {manages(user.role) && (
                        <label className="cart-discount">
                          Line discount
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={l.discount}
                            disabled={command.locked}
                            onChange={(e) =>
                              setCart(
                                cart.map((x) =>
                                  x.productId === l.productId
                                    ? { ...x, discount: Number(e.target.value) }
                                    : x,
                                ),
                              )
                            }
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="cart-summary">
                <ErrorNotice error={quote.error} />
                <span>
                  Subtotal
                  <strong>
                    {money(quote.data?.subtotal, settings.currency)}
                  </strong>
                </span>
                <span>
                  Discounts
                  <strong>
                    - {money(quote.data?.discount, settings.currency)}
                  </strong>
                </span>
                <span>
                  Tax
                  <strong>{money(quote.data?.tax, settings.currency)}</strong>
                </span>
                <span className="cart-total">
                  Total
                  <strong>{money(quote.data?.total, settings.currency)}</strong>
                </span>
                <Button
                  className="checkout-button"
                  disabled={!validQuote || !till.data || command.locked}
                  onClick={() => setPayment(true)}
                >
                  Collect payment <ArrowRight size={18} />
                </Button>
                <div className="cart-secondary">
                  <Button
                    variant="secondary"
                    disabled={command.locked || held.length >= 10}
                    onClick={() => {
                      setHeld([
                        ...held,
                        {
                          id: crypto.randomUUID(),
                          label: `Cart held ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
                          lines: cart,
                        },
                      ]);
                      setCart([]);
                      notify("Cart held. No stock has been reserved.");
                    }}
                  >
                    <Clock3 size={15} /> Hold cart
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={command.locked}
                    onClick={() => setCart([])}
                  >
                    Clear cart
                  </Button>
                </div>
                <small className="checkout-note">
                  <CheckCircle2 size={13} /> Authoritative prices, tax and stock
                  are checked by the server.
                </small>
              </div>
            </>
          ) : (
            <Empty
              title="Ready for your next sale"
              text="Scan a barcode or select a product to get started."
            />
          )}
        </Card>
      </div>
      {payment && quote.data && till.data && (
        <Modal
          title="Collect payment"
          locked={command.locked}
          onClose={() => setPayment(false)}
        >
          <CommandNotice command={command} />
          <TenderForm
            key={quote.data.total}
            total={quote.data.total}
            currency={settings.currency}
            discount={quote.data.discount > 0}
            disabled={command.locked}
            busy={command.busy}
            onSubmit={(payments, discountReason) =>
              command.run("/api/sales", {
                tillId: till.data!.id,
                lines,
                payments,
                expectedTotal: quote.data!.total,
                discountReason,
              })
            }
          />
        </Modal>
      )}
      {receipt && (
        <Modal
          title={`Sale complete · ${receipt.reference}`}
          onClose={() => setReceipt(null)}
        >
          <Receipt sale={receipt} />
        </Modal>
      )}
    </>
  );
}
