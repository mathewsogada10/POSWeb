import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useWorkspace } from "../../app/WorkspaceContext";
import { api } from "../../shared/api/client";
import { Button, ErrorNotice, Field, Modal } from "../../shared/components/ui";
import { dateTime } from "../../shared/lib/format";
import type { User } from "../../shared/types/api";

export function PasswordResetDialog({
  target,
  onClose,
}: {
  target: User;
  onClose: () => void;
}) {
  const { settings } = useWorkspace(),
    client = useQueryClient();
  const [currentPassword, setPassword] = useState("");
  const reset = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async () => {
      try {
        return await api<{
          username: string;
          temporaryPassword: string;
          expiresAt: string;
        }>(`/api/auth/users/${target.id}/password-reset`, {
          method: "POST",
          body: { currentPassword },
        });
      } finally {
        setPassword("");
      }
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["users"] });
    },
  });
  return (
    <Modal
      title={`Reset password for ${target.displayName}`}
      onClose={onClose}
      locked={reset.isPending}
    >
      {reset.data ? (
        <>
          <div className="notice warning">
            Share this temporary password through a private channel. It is shown
            only in this dialog and cannot be retrieved after closing it.
          </div>
          <Field label="Account username">
            <input readOnly value={reset.data.username} />
          </Field>
          <Field label="Temporary password">
            <input
              readOnly
              autoComplete="off"
              value={reset.data.temporaryPassword}
            />
          </Field>
          <p>
            Expires {dateTime(reset.data.expiresAt, settings.timeZone)}. The
            user must set a new password before accessing the workspace.
          </p>
          <Button onClick={onClose}>Done</Button>
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            reset.mutate();
          }}
        >
          <p>
            This immediately replaces {target.username}'s password and signs out
            all their sessions. Their open till and pending transaction records
            are not deleted.
          </p>
          <ErrorNotice error={reset.error} />
          {reset.error && (
            <div className="notice warning">
              If the response was lost, a reset may already have succeeded.
              Generate another temporary password here; it will invalidate the
              previous one.
            </div>
          )}
          <Field label="Your administrator password">
            <input
              type="password"
              required
              maxLength={128}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setPassword(event.target.value)}
              disabled={reset.isPending}
            />
          </Field>
          <div className="form-actions">
            <Button type="submit" busy={reset.isPending}>
              Generate temporary password
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
