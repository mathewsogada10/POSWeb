import { afterEach, expect, it, vi } from "vitest";
import { api } from "./client";

afterEach(() => {
  document.cookie = "XSRF-TOKEN=; Max-Age=0; Path=/";
  vi.unstubAllGlobals();
});
it("represents a successful absent current till as null, not an undefined query result", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(null, { status: 200 })),
  );
  expect(await api("/api/tills/current")).toBeNull();
});
it("uses the current CSRF cookie after login and subsequent command rotations", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ token: "before-login" })),
    )
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ user: { id: "user" } })),
    )
    .mockResolvedValueOnce(new Response(JSON.stringify({ id: "till" })))
    .mockResolvedValueOnce(new Response(JSON.stringify({ id: "receipt" })));
  vi.stubGlobal("fetch", fetcher);
  await api("/api/auth/login", { method: "POST", body: {} });
  document.cookie = "XSRF-TOKEN=after-login; Path=/";
  await api("/api/tills", { method: "POST", body: {} });
  document.cookie = "XSRF-TOKEN=after-command; Path=/";
  await api("/api/inventory/receipts", { method: "POST", body: {} });
  expect(fetcher.mock.calls.map(([path]) => path)).toEqual([
    "/api/auth/csrf",
    "/api/auth/login",
    "/api/tills",
    "/api/inventory/receipts",
  ]);
  expect(fetcher.mock.calls[1][1].headers["X-XSRF-TOKEN"]).toBe("before-login");
  expect(fetcher.mock.calls[2][1].headers["X-XSRF-TOKEN"]).toBe("after-login");
  expect(fetcher.mock.calls[3][1].headers["X-XSRF-TOKEN"]).toBe(
    "after-command",
  );
});
