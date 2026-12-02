import { useState } from "react";
import { useWorkspace } from "../../app/WorkspaceContext";
import { Button, CommandNotice, Field } from "../../shared/components/ui";
import { useCommand } from "../../shared/hooks/useCommand";
import type { Product } from "../../shared/types/api";

export function ProductForm({
  product,
  onDone,
}: {
  product: Product | null;
  onDone: () => void;
}) {
  const { user, notify } = useWorkspace();
  const [sku, setSku] = useState(product?.sku ?? ""),
    [name, setName] = useState(product?.name ?? ""),
    [category, setCategory] = useState(product?.category ?? ""),
    [unit, setUnit] = useState(product?.unit ?? "each"),
    [barcodes, setBarcodes] = useState(product?.barcodes.join(", ") ?? ""),
    [price, setPrice] = useState(product?.sellingPrice.toString() ?? ""),
    [tax, setTax] = useState(product?.taxRate.toString() ?? "0"),
    [reorder, setReorder] = useState(product?.reorderLevel.toString() ?? "0"),
    [active, setActive] = useState(product?.active ?? true);
  const command = useCommand<Product>(user.id, "product-edit", () => {
    notify(
      product
        ? "Product updated."
        : "Product created. Receive costed stock to make it available.",
    );
    onDone();
  });
  return (
    <>
      <CommandNotice command={command} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          command.run(
            `/api/products${product ? `/${product.id}` : ""}`,
            {
              sku,
              name,
              category,
              unit,
              barcodes: barcodes
                .split(",")
                .map((b) => b.trim())
                .filter(Boolean),
              sellingPrice: Number(price),
              taxRate: Number(tax),
              reorderLevel: Number(reorder),
              active,
              version: product?.version ?? null,
            },
            product ? "PUT" : "POST",
          );
        }}
      >
        <fieldset disabled={command.locked}>
          <div className="form-grid">
            <Field label="Product name">
              <input
                required
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label="SKU / item ID">
              <input
                required
                maxLength={50}
                value={sku}
                onChange={(e) => setSku(e.target.value)}
              />
            </Field>
            <Field label="Category">
              <input
                required
                maxLength={80}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </Field>
            <Field label="Unit of measure">
              <input
                required
                maxLength={20}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </Field>
            <Field label="Selling price, before tax">
              <input
                required
                type="number"
                min="0.01"
                max="999999999.99"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </Field>
            <Field label="Tax rate (%)">
              <input
                required
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={tax}
                onChange={(e) => setTax(e.target.value)}
              />
            </Field>
            <Field label="Reorder at or below">
              <input
                required
                type="number"
                min="0"
                step="0.001"
                value={reorder}
                onChange={(e) => setReorder(e.target.value)}
              />
            </Field>
            <Field
              label="Barcode aliases"
              hint="Comma-separated. Leading zeroes are preserved."
            >
              <input
                maxLength={1000}
                value={barcodes}
                onChange={(e) => setBarcodes(e.target.value)}
              />
            </Field>
          </div>
          <label className="check-field">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />{" "}
            Active and available for sale
          </label>
          <div className="notice info">
            Stock and buying costs are entered through receiving, never by
            editing this product. Existing receipts and historical profit stay
            unchanged.
          </div>
          <div className="form-actions">
            <Button type="submit" busy={command.busy}>
              {product ? "Save product" : "Create product"}
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
