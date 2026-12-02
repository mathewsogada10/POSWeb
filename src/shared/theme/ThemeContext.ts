import { createContext, useContext } from "react";

export type Theme = "light" | "dark";
export const themeStorageKey = "pos.appearance";
export const ThemeContext = createContext<{
  theme: Theme;
  setTheme: (theme: Theme) => void;
  error: string | null;
} | null>(null);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("ThemeProvider is required.");
  return context;
}
