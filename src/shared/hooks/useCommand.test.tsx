import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "../api/client";
import { useCommand } from "./useCommand";

vi.mock("../api/client", async (original) => ({
  ...(await original<typeof import("../api/client")>()),
  api: vi.fn(),
}));
const mockedApi = vi.mocked(api);
function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { mutations: { retry: false } } })
      }
    >
      {children}
    </QueryClientProvider>
  );
}
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});
describe("safe command recovery", () => {
  it("restores an uncertain sale and retries its original key and body", async () => {
    mockedApi.mockRejectedValueOnce(
      new ApiError(0, "NETWORK", "Unknown outcome"),
    );
    const first = renderHook(() => useCommand("user", "sale"), { wrapper });
    act(() => first.result.current.run("/api/sales", { expectedTotal: 125 }));
    await waitFor(() => expect(first.result.current.error).toBeTruthy());
    const original = mockedApi.mock.calls[0];
    first.unmount();
    mockedApi.mockResolvedValueOnce({ id: "sale-id" });
    const second = renderHook(() => useCommand("user", "sale"), { wrapper });
    expect(second.result.current.locked).toBe(true);
    act(() => second.result.current.retry());
    await waitFor(() => expect(second.result.current.locked).toBe(false));
    expect(mockedApi.mock.calls[1]).toEqual(original);
    expect(localStorage.length).toBe(0);
  });
  it("does not persist sensitive account creation requests", async () => {
    mockedApi.mockRejectedValueOnce(
      new ApiError(0, "NETWORK", "Unknown outcome"),
    );
    const hook = renderHook(
      () => useCommand("user", "create", undefined, { durable: false }),
      { wrapper },
    );
    act(() =>
      hook.result.current.run("/api/auth/users", {
        password: "test-only-password",
      }),
    );
    await waitFor(() => expect(hook.result.current.error).toBeTruthy());
    expect(localStorage.length).toBe(0);
  });
});
