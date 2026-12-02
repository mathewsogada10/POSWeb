import { useState } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { api } from "../api/client";
import type { Supplier } from "../types/api";
import { SupplierPicker } from "./SupplierPicker";

vi.mock(import("../api/client"), async (original) => ({
  ...(await original()),
  api: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function Form() {
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  return (
    <form>
      <SupplierPicker value={supplier} onChange={setSupplier} required />
    </form>
  );
}

it("loads suppliers in bounded pages and requires a real selection rather than arbitrary search text", async () => {
  vi.mocked(api).mockImplementation(async (path) => {
    const page = path.includes("page=1") ? 1 : 0;
    return {
      items: [
        {
          id: `${page}`,
          name: page ? "Last supplier" : "First supplier",
          contact: "Reference",
        },
      ],
      page,
      total: 11,
      pages: 2,
      size: 10,
    };
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <Form />
    </QueryClientProvider>,
  );
  const input = screen.getByLabelText("Supplier search");
  expect(input).toBeInvalid();
  fireEvent.focus(input);
  await screen.findByRole("button", { name: /First supplier/ });
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  fireEvent.click(await screen.findByRole("button", { name: /Last supplier/ }));
  expect(input).toHaveValue("Last supplier");
  expect(input).toBeValid();
  fireEvent.change(input, { target: { value: "arbitrary text" } });
  expect(input).toBeInvalid();
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith(
      expect.stringContaining("q=arbitrary%20text"),
    ),
  );
  expect(
    vi.mocked(api).mock.calls.every(([path]) => path.includes("size=10")),
  ).toBe(true);
  client.clear();
});
