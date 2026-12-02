import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import { useDebounced } from "../hooks/useDebounced";
import type { Page, Supplier } from "../types/api";
import { Button, ErrorNotice, Field, Loading, Pager } from "./ui";

export function SupplierPicker({
  value,
  onChange,
  required = false,
  disabled = false,
}: {
  value: Supplier | null;
  onChange: (supplier: Supplier | null) => void;
  required?: boolean;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState(""),
    [page, setPage] = useState(0),
    [open, setOpen] = useState(false);
  const q = useDebounced(query);
  const result = useQuery({
    queryKey: ["supplier-picker", q, page],
    queryFn: () =>
      api<Page<Supplier>>(
        `/api/purchasing/suppliers?q=${encodeURIComponent(q)}&page=${page}&size=10`,
      ),
    enabled: open && !disabled && !value,
  });
  return (
    <div className="product-picker supplier-picker">
      <Field
        label="Supplier search"
        hint={
          value
            ? `Selected: ${value.name}`
            : required
              ? "Search and choose a supplier from the results."
              : "Optional. Leave unselected for a direct receipt."
        }
      >
        <input
          type="search"
          value={value?.name ?? query}
          required={required}
          disabled={disabled}
          maxLength={150}
          ref={(input) => {
            input?.setCustomValidity(
              required && !value
                ? "Choose a supplier from the search results."
                : "",
            );
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search suppliers by name or contact..."
          onChange={(event) => {
            onChange(null);
            setQuery(event.target.value);
            setPage(0);
            setOpen(true);
          }}
        />
      </Field>
      {value && (
        <Button
          type="button"
          variant="ghost"
          disabled={disabled}
          onClick={() => {
            onChange(null);
            setQuery("");
            setPage(0);
            setOpen(true);
          }}
        >
          Change supplier
        </Button>
      )}
      {open && !value && !disabled && (
        <>
          <ErrorNotice error={result.error} />
          {result.isFetching && <Loading />}
          {result.data && (
            <>
              <div className="picker-results">
                {result.data.items.map((supplier) => (
                  <button
                    type="button"
                    key={supplier.id}
                    onClick={() => {
                      onChange(supplier);
                      setOpen(false);
                    }}
                  >
                    <span>
                      <strong>{supplier.name}</strong>
                      <small>{supplier.contact || "No contact details"}</small>
                    </span>
                  </button>
                ))}
                {!result.data.items.length && (
                  <div className="picker-empty">No matching suppliers.</div>
                )}
              </div>
              <Pager {...result.data} onPage={setPage} />
            </>
          )}
        </>
      )}
    </div>
  );
}
