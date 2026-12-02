import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { api } from "../api/client";
import { useDebounced } from "../hooks/useDebounced";
import { money, quantity } from "../lib/format";
import type { Page, Product } from "../types/api";
import { ErrorNotice } from "./ui";

export function ProductPicker({
  onPick,
  currency,
  disabled = false,
}: {
  onPick: (product: Product) => void;
  currency: string;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState(""),
    q = useDebounced(query);
  const result = useQuery({
    queryKey: ["picker", q],
    queryFn: () =>
      api<Page<Product>>(`/api/products?q=${encodeURIComponent(q)}&size=10`),
    enabled: !!q && !disabled,
  });
  return (
    <div className="product-picker">
      <div className="search-input">
        <Search size={17} />
        <input
          aria-label="Find product to add"
          disabled={disabled}
          placeholder="Search a product by name, SKU or barcode..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <ErrorNotice error={result.error} />
      {query && result.data && (
        <div className="picker-results">
          {result.data.items.length ? (
            result.data.items.map((p) => (
              <button
                type="button"
                key={p.id}
                onClick={() => {
                  onPick(p);
                  setQuery("");
                }}
              >
                <span>
                  <strong>{p.name}</strong>
                  <small>
                    {p.sku} · {quantity(p.quantity)} in stock
                  </small>
                </span>
                <span>{money(p.sellingPrice, currency)}</span>
              </button>
            ))
          ) : (
            <div className="picker-empty">No matching product found.</div>
          )}
        </div>
      )}
    </div>
  );
}
