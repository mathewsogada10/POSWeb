import { useLayoutEffect, useState, type ReactNode } from "react";
import { ThemeContext, themeStorageKey, type Theme } from "./ThemeContext";

function readPreference(): { theme: Theme; error: string | null } {
  try {
    const saved = localStorage.getItem(themeStorageKey);
    if (saved !== null && saved !== "light" && saved !== "dark")
      return {
        theme: "light",
        error:
          "The saved appearance setting is invalid. Select a theme to replace it.",
      };
    return { theme: saved ?? "light", error: null };
  } catch {
    return {
      theme: "light",
      error:
        "Appearance settings could not be read. Light mode is being used temporarily.",
    };
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState(readPreference);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = preference.theme;
  }, [preference.theme]);

  function setTheme(theme: Theme) {
    try {
      localStorage.setItem(themeStorageKey, theme);
      setPreference({ theme, error: null });
    } catch {
      setPreference({
        theme,
        error:
          "The theme changed for this session, but could not be saved. Check browser storage permissions.",
      });
    }
  }

  return (
    <ThemeContext.Provider value={{ ...preference, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
