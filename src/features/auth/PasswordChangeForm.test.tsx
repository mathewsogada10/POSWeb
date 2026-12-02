import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { api } from "../../shared/api/client";
import { PasswordChangeForm } from "./PasswordChangeForm";

vi.mock(import("../../shared/api/client"), async (original) => ({
  ...(await original()),
  api: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
});

it("rejects mismatched confirmation, then changes a temporary password without discarding financial recovery data", async () => {
  vi.mocked(api).mockResolvedValue(undefined);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(["me"], { passwordChangeRequired: true });
  client.setQueryData(["private-data"], ["cached"]);
  localStorage.setItem("pos.pending", "financial-request");
  render(
    <QueryClientProvider client={client}>
      <PasswordChangeForm temporary />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText("Temporary password"), {
    target: { value: "temporary-test-password" },
  });
  fireEvent.change(screen.getByLabelText("New password (12-72 characters)"), {
    target: { value: "new-private-password" },
  });
  fireEvent.change(screen.getByLabelText("Confirm new password"), {
    target: { value: "mismatch-password" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Update password & sign out" }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("do not match");
  expect(api).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Confirm new password"), {
    target: { value: "new-private-password" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Update password & sign out" }),
  );
  await waitFor(() => expect(client.getQueryData(["me"])).toBeNull());
  expect(client.getQueryData(["private-data"])).toBeUndefined();
  expect(localStorage.getItem("pos.pending")).toBe("financial-request");
  expect(JSON.stringify(localStorage)).not.toContain("password");
  expect(api).toHaveBeenCalledTimes(1);
  client.clear();
});
