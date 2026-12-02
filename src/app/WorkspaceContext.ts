import { createContext, useContext } from "react";
import type { Settings, User } from "../shared/types/api";

export const WorkspaceContext = createContext<{
  user: User;
  settings: Settings;
  notify: (message: string) => void;
} | null>(null);
export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("Workspace provider is missing.");
  return value;
}
