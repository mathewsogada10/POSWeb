import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Database,
  LockKeyhole,
  Server,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { useWorkspace } from "../../app/WorkspaceContext";
import { api } from "../../shared/api/client";
import { AppearanceSettings } from "../../shared/theme/AppearanceSettings";
import {
  Badge,
  Card,
  ErrorNotice,
  PageHeader,
  Pager,
} from "../../shared/components/ui";
import { dateTime, reports } from "../../shared/lib/format";
import type { AuditEvent, Page } from "../../shared/types/api";
import { PasswordChangeForm } from "../auth/PasswordChangeForm";

export default function SettingsPage() {
  const { user, settings } = useWorkspace();
  const [tab, setTab] = useState("workspace"),
    [page, setPage] = useState(0);
  const audit = useQuery({
    queryKey: ["audit", page],
    queryFn: () => api<Page<AuditEvent>>(`/api/reports/audit?page=${page}`),
    enabled: tab === "audit" && reports(user.role),
  });
  return (
    <>
      <PageHeader
        title="Workspace settings"
        description="Understand the rules behind your store and keep your access secure."
      />
      <div className="standalone-tabs">
        <button
          className={tab === "workspace" ? "active" : ""}
          onClick={() => setTab("workspace")}
        >
          Workspace
        </button>
        {reports(user.role) && (
          <button
            className={tab === "audit" ? "active" : ""}
            onClick={() => setTab("audit")}
          >
            Audit history
          </button>
        )}
      </div>
      {tab === "workspace" ? (
        <div className="settings-grid">
          <Card>
            <div className="card-heading">
              <div>
                <h2>
                  <SlidersHorizontal size={18} /> Store configuration
                </h2>
                <p>Managed centrally through backend environment settings.</p>
              </div>
              <Badge>Read-only here</Badge>
            </div>
            <dl className="settings-list">
              <dt>Store name</dt>
              <dd>{settings.storeName}</dd>
              <dt>Base currency</dt>
              <dd>{settings.currency}</dd>
              <dt>Business time zone</dt>
              <dd>{settings.timeZone}</dd>
              <dt>Price / tax mode</dt>
              <dd>Tax-exclusive prices · per-product tax rates</dd>
              <dt>Costing method</dt>
              <dd>Perpetual moving weighted average</dd>
              <dt>Locations</dt>
              <dd>Single business / primary location</dd>
              <dt>Electronic payments</dt>
              <dd>External-terminal recording with manual reconciliation</dd>
              <dt>Offline selling</dt>
              <dd>Not enabled · online-authoritative checkout</dd>
              <dt>Product identifiers</dt>
              <dd>Unique SKU and multiple unique barcode aliases</dd>
            </dl>
            <div className="notice info">
              <Server size={18} /> Configuration variables and deployment
              instructions are documented in POSServices/README.md. Changing
              currency or costing after trading begins requires a planned
              migration, not just a restart.
            </div>
          </Card>
          <div>
            <Card className="appearance-card">
              <div className="card-heading">
                <div>
                  <h2>Appearance</h2>
                  <p>Choose the look that works best at your counter.</p>
                </div>
              </div>
              <div className="card-form">
                <AppearanceSettings />
              </div>
            </Card>
            <Card>
              <div className="card-heading">
                <div>
                  <h2>
                    <LockKeyhole size={18} /> Change your password
                  </h2>
                  <p>This signs out all your sessions, including this one.</p>
                </div>
              </div>
              <PasswordChangeForm />
            </Card>
            <Card className="system-note">
              <ShieldCheck size={22} />
              <h3>Explicit, auditable operations</h3>
              <p>
                Posted stock movements and receipts are immutable. Changes to
                products, stock, till cash and team access are recorded with an
                actor and reference.
              </p>
              <Database size={22} />
              <h3>One shared source of truth</h3>
              <p>
                Android and web use the same Spring Boot API and PostgreSQL
                database. The web production build is served inside the backend
                application image.
              </p>
            </Card>
          </div>
        </div>
      ) : (
        <Card>
          <ErrorNotice error={audit.error} />
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>When / actor</th>
                  <th>Action</th>
                  <th>Reference</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {audit.data?.items.map((a) => (
                  <tr key={a.id}>
                    <td>
                      {dateTime(a.createdAt, settings.timeZone)}
                      <small>{a.actor}</small>
                    </td>
                    <td>
                      <Badge>{a.action.replaceAll("_", " ")}</Badge>
                    </td>
                    <td className="mono">{a.reference}</td>
                    <td>{a.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {audit.data && <Pager {...audit.data} onPage={setPage} />}
        </Card>
      )}
    </>
  );
}
