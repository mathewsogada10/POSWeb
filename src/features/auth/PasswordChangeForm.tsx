import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../../shared/api/client";
import { Button, ErrorNotice, Field } from "../../shared/components/ui";

export function PasswordChangeForm({
  temporary = false,
}: {
  temporary?: boolean;
}) {
  const client = useQueryClient();
  const [currentPassword, setCurrent] = useState(""),
    [newPassword, setNew] = useState(""),
    [confirmation, setConfirmation] = useState("");
  const change = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async () => {
      if (newPassword !== confirmation)
        throw new Error("The new passwords do not match.");
      await api("/api/auth/password", {
        method: "POST",
        body: { currentPassword, newPassword },
      });
    },
    onSuccess: () => {
      setCurrent("");
      setNew("");
      setConfirmation("");
      client.removeQueries({
        predicate: (query) => query.queryKey[0] !== "me",
      });
      client.setQueryData(["me"], null);
    },
  });
  return (
    <form
      className="card-form"
      onSubmit={(event) => {
        event.preventDefault();
        change.mutate();
      }}
    >
      <ErrorNotice error={change.error} />
      {change.error instanceof ApiError && change.error.uncertain && (
        <p className="notice warning">
          The change may have completed. Sign out and try your new password
          before requesting another administrator reset. Password requests are
          not saved for automatic recovery.
        </p>
      )}
      <fieldset disabled={change.isPending}>
        <Field label={temporary ? "Temporary password" : "Current password"}>
          <input
            type="password"
            required
            autoComplete="current-password"
            maxLength={128}
            value={currentPassword}
            onChange={(event) => setCurrent(event.target.value)}
          />
        </Field>
        <Field
          label="New password (12-72 characters)"
          hint="Must differ from your current or temporary password; at most 72 UTF-8 bytes."
        >
          <input
            type="password"
            required
            minLength={12}
            maxLength={72}
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNew(event.target.value)}
          />
        </Field>
        <Field label="Confirm new password">
          <input
            type="password"
            required
            minLength={12}
            maxLength={72}
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </Field>
        <Button type="submit" busy={change.isPending}>
          Update password &amp; sign out
        </Button>
      </fieldset>
    </form>
  );
}
