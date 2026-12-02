import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";

interface Pending {
  path: string;
  body: unknown;
  key: string;
  method: string;
}
function read(key: string): Pending | null {
  const value = localStorage.getItem(key);
  if (!value) return null;
  const data: unknown = JSON.parse(value);
  if (
    typeof data !== "object" ||
    data === null ||
    !("path" in data) ||
    typeof data.path !== "string" ||
    !data.path.startsWith("/api/") ||
    !("key" in data) ||
    typeof data.key !== "string" ||
    !("method" in data) ||
    typeof data.method !== "string" ||
    !("body" in data)
  )
    throw new Error(
      "A saved request is invalid. Contact support before clearing browser storage.",
    );
  return {
    path: data.path,
    body: data.body,
    key: data.key,
    method: data.method,
  };
}

export function useCommand<T>(
  userId: string,
  name: string,
  onSuccess?: (result: T) => void,
  options: { durable?: boolean } = {},
) {
  const durable = options.durable !== false;
  const storageKey = `pos.pending.${userId}.${name}`;
  const [pending, setPending] = useState<Pending | null>(() =>
    durable ? read(storageKey) : null,
  );
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (command: Pending) =>
      api<T>(command.path, {
        method: command.method,
        body: command.body,
        key: command.key,
      }),
    onSuccess: (result) => {
      localStorage.removeItem(storageKey);
      setPending(null);
      void client.invalidateQueries();
      onSuccess?.(result);
    },
    onError: (error) => {
      if (error instanceof ApiError && !error.uncertain) {
        localStorage.removeItem(storageKey);
        setPending(null);
      }
    },
  });
  function run(path: string, body: unknown = {}, method = "POST") {
    if (pending) {
      mutation.mutate(pending);
      return;
    }
    const command = { path, body, method, key: crypto.randomUUID() };
    if (durable) localStorage.setItem(storageKey, JSON.stringify(command));
    setPending(command);
    mutation.mutate(command);
  }
  return {
    run,
    retry: () => {
      if (pending) mutation.mutate(pending);
    },
    pending,
    busy: mutation.isPending,
    locked: !!pending,
    error: mutation.error,
    resetError: mutation.reset,
  };
}
