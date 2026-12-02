import { useState } from "react";

export function usePersistentState<T>(
  key: string,
  initial: T,
  valid: (value: unknown) => value is T,
) {
  const [value, setValue] = useState<T>(() => {
    const saved = localStorage.getItem(key);
    if (!saved) return initial;
    const parsed: unknown = JSON.parse(saved);
    if (!valid(parsed))
      throw new Error(
        "Saved workspace data is invalid. Contact support before clearing browser storage.",
      );
    return parsed;
  });
  function update(next: T | ((previous: T) => T)) {
    setValue((previous) => {
      const result =
        typeof next === "function" ? (next as (p: T) => T)(previous) : next;
      localStorage.setItem(key, JSON.stringify(result));
      return result;
    });
  }
  return [value, update] as const;
}
