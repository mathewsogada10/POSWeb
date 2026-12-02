import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Plus,
  Wallet,
} from "lucide-react";
import { useWorkspace } from "../../app/WorkspaceContext";
import { api } from "../../shared/api/client";
import {
  Badge,
  Button,
  Card,
  CommandNotice,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Metric,
  Modal,
  PageHeader,
  Pager,
} from "../../shared/components/ui";
import { useCommand } from "../../shared/hooks/useCommand";
import { dateTime, manages, money, reports } from "../../shared/lib/format";
import type {
  CashMovement,
  Page,
  Payment,
  Register,
  Till,
} from "../../shared/types/api";

export default function TillPage() {
  const { user, settings } = useWorkspace(),
    manager = manages(user.role),
    canReport = reports(user.role),
    canOperate = manager || user.role === "CASHIER";
  const [tab, setTab] = useState(canOperate ? "current" : "history"),
    [page, setPage] = useState(0),
    [cashFor, setCashFor] = useState<Till | null>(null),
    [closeFor, setCloseFor] = useState<Till | null>(null),
    [reconcile, setReconcile] = useState<Payment | null>(null),
    [addRegister, setAddRegister] = useState(false);
  const current = useQuery({
    queryKey: ["current-till"],
    queryFn: () => api<Till | null>("/api/tills/current"),
    enabled: canOperate,
  });
  const history = useQuery({
    queryKey: ["tills", page],
    queryFn: () => api<Page<Till>>(`/api/tills?page=${page}`),
    enabled: canReport && tab === "history",
  });
  const pending = useQuery({
    queryKey: ["unreconciled", page],
    queryFn: () =>
      api<Page<Payment>>(`/api/sales/payments/unreconciled?page=${page}`),
    enabled: canReport && tab === "payments",
  });
  const movements = useQuery({
    queryKey: ["cash-movements", current.data?.id],
    queryFn: () =>
      api<CashMovement[]>(`/api/tills/${current.data!.id}/movements`),
    enabled: !!current.data && tab === "current",
  });
  return (
    <>
      <PageHeader
        title="Cash & tills"
        description="Open with a float. Trade with confidence. Close with a clear count."
      >
        {manager && (
          <Button variant="secondary" onClick={() => setAddRegister(true)}>
            <Plus size={16} /> Add register
          </Button>
        )}
      </PageHeader>
      <div className="standalone-tabs">
        {canOperate && (
          <button
            className={tab === "current" ? "active" : ""}
            onClick={() => {
              setTab("current");
              setPage(0);
            }}
          >
            My till
          </button>
        )}
        {canReport && (
          <>
            <button
              className={tab === "history" ? "active" : ""}
              onClick={() => {
                setTab("history");
                setPage(0);
              }}
            >
              Till history
            </button>
            <button
              className={tab === "payments" ? "active" : ""}
              onClick={() => {
                setTab("payments");
                setPage(0);
              }}
            >
              External tender reconciliation
            </button>
          </>
        )}
      </div>
      <ErrorNotice
        error={
          current.error || history.error || pending.error || movements.error
        }
      />
      {tab === "current" &&
        (current.isPending ? (
          <Loading />
        ) : current.data ? (
          <>
            <div className="metrics three">
              <Metric
                label="Opening float"
                value={money(current.data.openingCash, settings.currency)}
                detail={current.data.register}
                icon={<Wallet size={20} />}
              />
              <Metric
                label="Expected cash"
                value={money(current.data.expectedCash, settings.currency)}
                detail="Cash sales + paid-in - refunds - paid-out - safe drops"
                icon={<ArrowDownLeft size={20} />}
                tone="green"
              />
              <Card className="till-actions">
                <Badge tone="green">Till is open</Badge>
                <strong>{current.data.cashier}</strong>
                <small>
                  Opened {dateTime(current.data.openedAt, settings.timeZone)}
                </small>
                <div>
                  {manager && (
                    <Button
                      variant="secondary"
                      onClick={() => setCashFor(current.data!)}
                    >
                      Cash movement
                    </Button>
                  )}
                  <Button onClick={() => setCloseFor(current.data!)}>
                    Count & close till
                  </Button>
                </div>
              </Card>
            </div>
            <Card>
              <div className="card-heading">
                <div>
                  <h2>Paid-in, paid-out & safe drops</h2>
                  <p>
                    Sales and refunds are included automatically in the expected
                    drawer balance.
                  </p>
                </div>
              </div>
              {movements.data?.length ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>When</th>
                        <th>Type</th>
                        <th>Reason</th>
                        <th>Actor</th>
                        <th className="number">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movements.data.map((m) => (
                        <tr key={m.id}>
                          <td>{dateTime(m.createdAt, settings.timeZone)}</td>
                          <td>
                            <Badge>{m.type.replace("_", " ")}</Badge>
                          </td>
                          <td>{m.reason}</td>
                          <td>{m.actor}</td>
                          <td className="number strong">
                            {money(m.amount, settings.currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty
                  title="No manual cash movements"
                  text={
                    manager
                      ? "Use Cash movement for a paid-in, paid-out or safe drop."
                      : "A manager can record approved cash movements for your till."
                  }
                />
              )}
            </Card>
          </>
        ) : (
          <Card className="open-till-card">
            <div className="quick-icon mint">
              <Wallet size={28} />
            </div>
            <h2>Start your trading session</h2>
            <p>
              Select the physical register and count the opening cash float.
            </p>
            <OpenTillForm />
          </Card>
        ))}
      {tab === "history" && (
        <Card>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Register / cashier</th>
                  <th>Opened</th>
                  <th>Status</th>
                  <th className="number">Expected</th>
                  <th className="number">Counted</th>
                  <th className="number">Variance</th>
                  {manager && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {history.data?.items.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.register}</strong>
                      <small>{t.cashier}</small>
                    </td>
                    <td>{dateTime(t.openedAt, settings.timeZone)}</td>
                    <td>
                      <Badge tone={t.closedAt ? "" : "green"}>
                        {t.closedAt ? "Closed" : "Open"}
                      </Badge>
                      {t.closeReason && <small>{t.closeReason}</small>}
                    </td>
                    <td className="number">
                      {money(t.expectedCash, settings.currency)}
                    </td>
                    <td className="number">
                      {money(t.countedCash, settings.currency)}
                    </td>
                    <td className={`number ${t.variance ? "low-text" : ""}`}>
                      {money(t.variance, settings.currency)}
                    </td>
                    {manager && (
                      <td>
                        {!t.closedAt && (
                          <div className="row-actions">
                            <Button
                              variant="ghost"
                              onClick={() => setCashFor(t)}
                            >
                              Cash
                            </Button>
                            <Button
                              variant="secondary"
                              onClick={() => setCloseFor(t)}
                            >
                              Close
                            </Button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {history.data && <Pager {...history.data} onPage={setPage} />}
        </Card>
      )}
      {tab === "payments" && (
        <Card>
          <div className="card-heading">
            <div>
              <h2>Verify external money movement</h2>
              <p>
                Compare these recorded references with provider statements
                before marking them reconciled.
              </p>
            </div>
            <Badge tone="amber">Not an automatic bank reconciliation</Badge>
          </div>
          {pending.data?.items.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Receipt</th>
                    <th>Method / reference</th>
                    <th>When</th>
                    <th className="number">Amount</th>
                    <th>Review</th>
                  </tr>
                </thead>
                <tbody>
                  {pending.data.items.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <strong>{p.reference}</strong>
                        <small>{p.refund ? "Refund" : "Sale payment"}</small>
                      </td>
                      <td>
                        {p.method.replace("_", " ")}
                        <small>{p.externalReference}</small>
                      </td>
                      <td>{dateTime(p.createdAt, settings.timeZone)}</td>
                      <td className="number">
                        {money(p.amount, settings.currency)}
                      </td>
                      <td>
                        {manager ? (
                          <Button
                            variant="secondary"
                            onClick={() => setReconcile(p)}
                          >
                            <CheckCircle2 size={16} /> Reconcile
                          </Button>
                        ) : (
                          <Badge tone="amber">Needs manager review</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="All recorded tenders reviewed"
              text="Unreconciled external card and mobile-money references will appear here."
            />
          )}
          {pending.data && <Pager {...pending.data} onPage={setPage} />}
        </Card>
      )}
      {cashFor && (
        <Modal
          title={`Cash movement · ${cashFor.register}`}
          onClose={() => setCashFor(null)}
        >
          <CashForm till={cashFor} onDone={() => setCashFor(null)} />
        </Modal>
      )}
      {closeFor && (
        <Modal
          title={`Close till · ${closeFor.register}`}
          onClose={() => setCloseFor(null)}
        >
          <CloseForm till={closeFor} onDone={() => setCloseFor(null)} />
        </Modal>
      )}
      {reconcile && (
        <Modal
          title={`Reconcile ${reconcile.reference}`}
          onClose={() => setReconcile(null)}
        >
          <ReconcileForm
            payment={reconcile}
            onDone={() => setReconcile(null)}
          />
        </Modal>
      )}
      {addRegister && (
        <Modal
          title="Add a physical register"
          onClose={() => setAddRegister(false)}
        >
          <RegisterForm onDone={() => setAddRegister(false)} />
        </Modal>
      )}
    </>
  );
}
function OpenTillForm() {
  const { user, notify } = useWorkspace(),
    [register, setRegister] = useState(""),
    [float, setFloat] = useState("");
  const registers = useQuery({
    queryKey: ["registers"],
    queryFn: () => api<Register[]>("/api/tills/registers"),
  });
  const command = useCommand<Till>(user.id, "till-open", () =>
    notify("Till opened. You are ready to sell."),
  );
  return (
    <>
      <CommandNotice command={command} />
      <ErrorNotice error={registers.error} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          command.run("/api/tills", {
            registerId: register,
            openingCash: Number(float),
          });
        }}
      >
        <fieldset disabled={command.locked}>
          <Field label="Register">
            <select
              required
              value={register}
              onChange={(e) => setRegister(e.target.value)}
            >
              <option value="">Choose a register</option>
              {registers.data?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Opening cash float">
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={float}
              onChange={(e) => setFloat(e.target.value)}
            />
          </Field>
          <Button type="submit" busy={command.busy}>
            Open till <ArrowUpRight size={17} />
          </Button>
        </fieldset>
      </form>
    </>
  );
}
function CashForm({ till, onDone }: { till: Till; onDone: () => void }) {
  const { user, notify } = useWorkspace(),
    [type, setType] = useState("PAID_IN"),
    [amount, setAmount] = useState(""),
    [reason, setReason] = useState("");
  const command = useCommand<Till>(user.id, "cash-movement", () => {
    notify("Cash movement posted.");
    onDone();
  });
  return (
    <>
      <CommandNotice command={command} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          command.run(`/api/tills/${till.id}/cash`, {
            type,
            amount: Number(amount),
            reason,
          });
        }}
      >
        <fieldset disabled={command.locked}>
          <Field label="Movement type">
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="PAID_IN">Paid in</option>
              <option value="PAID_OUT">Paid out</option>
              <option value="SAFE_DROP">Safe drop</option>
            </select>
          </Field>
          <Field label="Amount">
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label="Reason / source reference">
            <textarea
              required
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <div className="notice info">
            Cash movements affect the drawer, not merchandise sales or a full
            expense ledger. Keep an external accounting reference where
            appropriate.
          </div>
          <div className="form-actions">
            <Button type="submit" busy={command.busy}>
              Record cash movement
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
function CloseForm({ till, onDone }: { till: Till; onDone: () => void }) {
  const { user, settings, notify } = useWorkspace(),
    [count, setCount] = useState(""),
    [reason, setReason] = useState("");
  const command = useCommand<Till>(user.id, "till-close", (result) => {
    notify(
      `Till closed. Variance: ${money(result.variance, settings.currency)}.`,
    );
    onDone();
  });
  return (
    <>
      <CommandNotice command={command} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          command.run(`/api/tills/${till.id}/close`, {
            countedCash: Number(count),
            reason,
          });
        }}
      >
        <fieldset disabled={command.locked}>
          <p>
            Expected drawer cash:{" "}
            <strong>{money(till.expectedCash, settings.currency)}</strong>
          </p>
          <Field label="Actual cash counted">
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </Field>
          <Field label="Closing notes / variance explanation">
            <textarea
              maxLength={500}
              required={count !== "" && Number(count) !== till.expectedCash}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <div className="notice warning">
            Closing locks this session. Sales and cash movements cannot be added
            afterward. Any variance must be explained.
          </div>
          <div className="form-actions">
            <Button type="submit" busy={command.busy}>
              Close and lock till
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
function ReconcileForm({
  payment,
  onDone,
}: {
  payment: Payment;
  onDone: () => void;
}) {
  const { user, settings, notify } = useWorkspace(),
    [note, setNote] = useState("");
  const command = useCommand<Payment>(user.id, "payment-reconcile", () => {
    notify("External payment manually reconciled with an audit reference.");
    onDone();
  });
  return (
    <>
      <CommandNotice command={command} />
      <p>
        {payment.method} · {money(payment.amount, settings.currency)}
        <br />
        Reference: <strong>{payment.externalReference}</strong>
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          command.run(`/api/sales/payments/${payment.id}/reconcile`, { note });
        }}
      >
        <fieldset disabled={command.locked}>
          <Field label="Statement / settlement evidence and notes">
            <textarea
              required
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <div className="form-actions">
            <Button type="submit" busy={command.busy}>
              Mark manually reconciled
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
function RegisterForm({ onDone }: { onDone: () => void }) {
  const { user, notify } = useWorkspace(),
    [name, setName] = useState("");
  const command = useCommand<Register>(user.id, "register-create", () => {
    notify("Register added.");
    onDone();
  });
  return (
    <>
      <CommandNotice command={command} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          command.run("/api/tills/registers", { name });
        }}
      >
        <fieldset disabled={command.locked}>
          <Field label="Register name">
            <input
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Counter 2"
            />
          </Field>
          <div className="form-actions">
            <Button type="submit" busy={command.busy}>
              Add register
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
