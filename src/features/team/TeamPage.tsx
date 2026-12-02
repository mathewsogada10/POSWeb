import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, ShieldCheck, UserRound } from "lucide-react";
import { useWorkspace } from "../../app/WorkspaceContext";
import { api } from "../../shared/api/client";
import {
  Badge,
  Button,
  Card,
  CommandNotice,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  PageHeader,
} from "../../shared/components/ui";
import { useCommand } from "../../shared/hooks/useCommand";
import type { Role, User } from "../../shared/types/api";
import { PasswordResetDialog } from "./PasswordResetDialog";

const descriptions: Record<Role, string> = {
  ADMIN: "Owner access, team administration and all operations",
  MANAGER: "Inventory, sales, returns, tills, approvals and reports",
  CASHIER: "Checkout, own sales and own till; no buying costs or profit",
  INVENTORY: "Suppliers, orders, receiving and counts; no sales or profit",
  AUDITOR: "Read-only sales, financial reports and audit history",
};
export default function TeamPage() {
  const { user, notify } = useWorkspace(),
    [creating, setCreating] = useState(false),
    [resetting, setResetting] = useState<User | null>(null),
    [changing, setChanging] = useState<User | null>(null);
  const users = useQuery({
    queryKey: ["users"],
    queryFn: () => api<User[]>("/api/auth/users"),
  });
  const command = useCommand<User>(user.id, "user-state", (result) => {
    notify(`${result.displayName} ${result.active ? "enabled" : "disabled"}.`);
    setChanging(null);
  });
  return (
    <>
      <PageHeader
        title="Team access"
        description="Individual accounts. Clear responsibilities. The right level of access."
      >
        <Button onClick={() => setCreating(true)}>
          <Plus size={17} /> Add team member
        </Button>
      </PageHeader>
      <CommandNotice command={command} />
      <ErrorNotice error={users.error} />
      <Card>
        {users.isPending ? (
          <Loading />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Team member</th>
                  <th>Role</th>
                  <th>Access</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.data?.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="product-cell">
                        <span className="avatar">
                          <UserRound size={18} />
                        </span>
                        <div>
                          <strong>{u.displayName}</strong>
                          <small>
                            {u.username}
                            {u.id === user.id ? " · you" : ""}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Badge>{u.role}</Badge>
                    </td>
                    <td>{descriptions[u.role]}</td>
                    <td>
                      <Badge tone={u.active ? "green" : ""}>
                        {u.active ? "Active" : "Disabled"}
                      </Badge>
                      {u.passwordChangeRequired && (
                        <Badge tone="amber">Password change required</Badge>
                      )}
                    </td>
                    <td>
                      <div className="row-actions">
                        <Button
                          variant="ghost"
                          disabled={
                            u.id === user.id || !u.active || command.locked
                          }
                          onClick={() => setResetting(u)}
                        >
                          Reset password
                        </Button>
                        <Button
                          variant="ghost"
                          disabled={u.id === user.id || command.locked}
                          onClick={() => setChanging(u)}
                        >
                          {u.active ? "Disable access" : "Enable access"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <div className="notice info">
        <ShieldCheck size={18} /> Disabling an account revokes its sessions
        immediately. Resetting a password revokes sessions and issues a new
        temporary password once, valid for 24 hours. The user must change it at
        sign-in. Existing passwords are never revealed. Use Workspace settings
        to change your own password.
      </div>
      {creating && (
        <Modal title="Add team member" onClose={() => setCreating(false)}>
          <UserForm onDone={() => setCreating(false)} />
        </Modal>
      )}
      {resetting && (
        <PasswordResetDialog
          target={resetting}
          onClose={() => setResetting(null)}
        />
      )}
      {changing && (
        <Modal
          title={`${changing.active ? "Disable" : "Enable"} ${changing.displayName}?`}
          locked={command.locked}
          onClose={() => setChanging(null)}
        >
          <CommandNotice command={command} />
          <p>
            {changing.active
              ? "This account will no longer be able to sign in, and its sessions will be revoked. Close any open till first through Cash & tills."
              : "This account will be able to sign in again with its existing role."}
          </p>
          <div className="form-actions">
            <Button
              variant={changing.active ? "danger" : "primary"}
              busy={command.busy}
              disabled={command.locked}
              onClick={() =>
                command.run(
                  `/api/auth/users/${changing.id}`,
                  { active: !changing.active },
                  "PATCH",
                )
              }
            >
              {changing.active ? "Disable account" : "Enable account"}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
function UserForm({ onDone }: { onDone: () => void }) {
  const { user, notify } = useWorkspace(),
    [username, setUsername] = useState(""),
    [displayName, setName] = useState(""),
    [role, setRole] = useState<Role>("CASHIER"),
    [password, setPassword] = useState("");
  const command = useCommand<User>(
    user.id,
    "user-create",
    () => {
      setPassword("");
      notify(
        "Team member created. Share the initial password through a secure channel.",
      );
      onDone();
    },
    { durable: false },
  );
  return (
    <>
      <CommandNotice command={command} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          command.run("/api/auth/users", {
            username,
            displayName,
            role,
            password,
          });
        }}
      >
        <fieldset disabled={command.locked}>
          <Field label="Display name">
            <input
              required
              maxLength={100}
              value={displayName}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Username">
            <input
              required
              pattern="[a-zA-Z0-9._-]{3,50}"
              autoComplete="off"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </Field>
          <Field label="Role">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
            >
              {Object.entries(descriptions).map(([r, d]) => (
                <option key={r} value={r}>
                  {r} · {d}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Initial password"
            hint="12-72 characters. Ask the user to change it after signing in."
          >
            <input
              type="password"
              required
              minLength={12}
              maxLength={72}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <div className="form-actions">
            <Button type="submit" busy={command.busy}>
              Create account
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
