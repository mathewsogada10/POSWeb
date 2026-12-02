import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../shared/api/client";
import { Button, Card, ErrorNotice } from "../../shared/components/ui";
import type { User } from "../../shared/types/api";
import { PasswordChangeForm } from "./PasswordChangeForm";

export function PasswordChangePage({ user }: { user: User }) {
  const client = useQueryClient();
  const logout = useMutation({
    mutationFn: () => api("/api/auth/logout", { method: "POST" }),
    onSuccess: () => {
      client.clear();
      client.setQueryData(["me"], null);
    },
  });
  return (
    <main className="password-change-page">
      <Card>
        <div className="card-heading">
          <div>
            <h1>Set your new password</h1>
            <p>
              {user.displayName}, your administrator issued a temporary
              password. Set a private password before opening the workspace.
            </p>
          </div>
        </div>
        <PasswordChangeForm temporary />
        <div className="card-form">
          <p>
            After saving, sign in again with your new password. All existing
            sessions will be revoked. Pending transaction recovery data is kept.
          </p>
          <ErrorNotice error={logout.error} />
          <Button
            variant="ghost"
            onClick={() => logout.mutate()}
            busy={logout.isPending}
          >
            Sign out
          </Button>
        </div>
      </Card>
    </main>
  );
}
