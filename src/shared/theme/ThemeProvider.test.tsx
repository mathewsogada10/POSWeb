import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AppearanceSettings } from "./AppearanceSettings";
import { ThemeProvider } from "./ThemeProvider";
import { themeStorageKey } from "./ThemeContext";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

function renderSettings() {
  return render(
    <ThemeProvider>
      <AppearanceSettings />
    </ThemeProvider>,
  );
}

it("applies and persists appearance changes, restoring the selection after remount", () => {
  const first = renderSettings();
  expect(document.documentElement).toHaveAttribute("data-theme", "light");
  fireEvent.change(screen.getByLabelText("Appearance"), {
    target: { value: "dark" },
  });
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  expect(localStorage.getItem(themeStorageKey)).toBe("dark");
  first.unmount();
  renderSettings();
  expect(screen.getByLabelText("Appearance")).toHaveValue("dark");
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  fireEvent.change(screen.getByLabelText("Appearance"), {
    target: { value: "light" },
  });
  expect(localStorage.getItem(themeStorageKey)).toBe("light");
  expect(document.documentElement).toHaveAttribute("data-theme", "light");
});

it("keeps theme changes usable and reports a storage failure instead of claiming they were saved", () => {
  renderSettings();
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Storage blocked", "SecurityError");
  });
  fireEvent.change(screen.getByLabelText("Appearance"), {
    target: { value: "dark" },
  });
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  expect(screen.getByRole("alert")).toHaveTextContent("could not be saved");
});

it("reports invalid saved preferences and allows replacing them", () => {
  localStorage.setItem(themeStorageKey, "invalid");
  renderSettings();
  expect(screen.getByRole("alert")).toHaveTextContent("invalid");
  fireEvent.change(screen.getByLabelText("Appearance"), {
    target: { value: "dark" },
  });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(localStorage.getItem(themeStorageKey)).toBe("dark");
});
