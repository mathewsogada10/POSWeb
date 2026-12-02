import { cloneElement, useEffect, useId, useRef } from "react";
import type { ButtonHTMLAttributes, ReactElement, ReactNode } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  LoaderCircle,
  PackageOpen,
  X,
} from "lucide-react";
import { ApiError } from "../api/client";

export function Button({
  variant = "primary",
  busy,
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  busy?: boolean;
}) {
  return (
    <button
      {...props}
      className={`button ${variant} ${className}`}
      disabled={props.disabled || busy}
    >
      {busy && <LoaderCircle size={16} className="spin" />}
      {children}
    </button>
  );
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactElement<{ id?: string; "aria-describedby"?: string }>;
  hint?: string;
}) {
  const generated = useId();
  const id = children.props.id ?? generated;
  const description =
    [children.props["aria-describedby"], hint ? `${id}-hint` : undefined]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id, "aria-describedby": description })}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">YOUR RETAIL WORKSPACE</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="heading-actions">{children}</div>
    </div>
  );
}
export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`card ${className}`}>{children}</section>;
}
export function Metric({
  label,
  value,
  detail,
  icon,
  tone = "",
}: {
  label: string;
  value: ReactNode;
  detail: string;
  icon: ReactNode;
  tone?: string;
}) {
  return (
    <Card className={`metric ${tone}`}>
      <div className="metric-top">
        <span>{label}</span>
        <div className="metric-icon">{icon}</div>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </Card>
  );
}
export function Badge({
  children,
  tone = "",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
export function Empty({
  title = "Nothing here yet",
  text = "New activity will appear here.",
  children,
}: {
  title?: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <PackageOpen size={32} strokeWidth={1.4} />
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}
export function Loading() {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" size={22} /> Loading workspace...
    </div>
  );
}
export function ErrorNotice({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <div className="notice error" role="alert">
      <AlertCircle size={18} />
      <div>
        {error instanceof Error ? error.message : "Something went wrong."}
        {error instanceof ApiError && Object.keys(error.fields).length > 0 && (
          <ul>
            {Object.entries(error.fields).map(([field, message]) => (
              <li key={field}>
                {field}: {message}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
export function CommandNotice({
  command,
}: {
  command: {
    locked: boolean;
    busy: boolean;
    error: Error | null;
    retry: () => void;
  };
}) {
  return (
    <>
      <ErrorNotice error={command.error} />
      {command.locked && !command.busy && (
        <div className="notice warning" role="alert">
          <div>
            A request is saved for safe recovery. Retry it unchanged to confirm
            its outcome. Do not collect payment again.
          </div>
          <Button variant="secondary" onClick={command.retry}>
            Retry saved request
          </Button>
        </div>
      )}
    </>
  );
}
export function Pager({
  page,
  pages,
  total,
  onPage,
}: {
  page: number;
  pages: number;
  total: number;
  onPage: (page: number) => void;
}) {
  return (
    <div className="pager">
      <span>
        {total} record{total === 1 ? "" : "s"} · Page {page + 1} of{" "}
        {Math.max(pages, 1)}
      </span>
      <div>
        <Button
          variant="ghost"
          aria-label="Previous page"
          disabled={page === 0}
          onClick={() => onPage(page - 1)}
        >
          <ArrowLeft size={16} />
        </Button>
        <Button
          variant="ghost"
          aria-label="Next page"
          disabled={page + 1 >= pages}
          onClick={() => onPage(page + 1)}
        >
          <ArrowRight size={16} />
        </Button>
      </div>
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  locked = false,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  locked?: boolean;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? "wide" : ""}`}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        if (!locked) onClose();
      }}
    >
      <div className="modal-header">
        <h2 id={id}>{title}</h2>
        <Button
          variant="ghost"
          aria-label="Close dialog"
          onClick={onClose}
          disabled={locked}
        >
          <X size={20} />
        </Button>
      </div>
      <div className="modal-content">{children}</div>
    </dialog>
  );
}
