import { Component, lazy, Suspense, useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  CircleHelp,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  ScanBarcode,
  Settings2,
  ShoppingBag,
  UsersRound,
  Wallet,
  X,
} from "lucide-react";
import { api, ApiError } from "../shared/api/client";
import { Button, ErrorNotice, Loading } from "../shared/components/ui";
import { manages, reports } from "../shared/lib/format";
import type { Settings, User } from "../shared/types/api";
import { LoginPage } from "../features/auth/LoginPage";
import { PasswordChangePage } from "../features/auth/PasswordChangePage";
import { WorkspaceContext } from "./WorkspaceContext";

const Dashboard = lazy(() => import("../features/dashboard/DashboardPage"));
const Checkout = lazy(() => import("../features/checkout/CheckoutPage"));
const Inventory = lazy(() => import("../features/inventory/InventoryPage"));
const Purchasing = lazy(() => import("../features/purchasing/PurchasingPage"));
const Till = lazy(() => import("../features/till/TillPage"));
const Sales = lazy(() => import("../features/sales/SalesPage"));
const Reports = lazy(() => import("../features/reports/ReportsPage"));
const Team = lazy(() => import("../features/team/TeamPage"));
const SettingsPage = lazy(() => import("../features/settings/SettingsPage"));

class Boundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    return this.state.error ? (
      <main className="fatal">
        <h1>The workspace needs attention</h1>
        <ErrorNotice error={this.state.error} />
        <Button onClick={() => window.location.reload()}>
          Reload workspace
        </Button>
        <p>Do not clear browser data if a transaction's outcome is unknown.</p>
      </main>
    ) : (
      this.props.children
    );
  }
}
export function App() {
  return (
    <Boundary>
      <Session />
    </Boundary>
  );
}
function Session() {
  const client = useQueryClient();
  const user = useQuery({
    queryKey: ["me"],
    queryFn: () => api<User | null>("/api/auth/me"),
    staleTime: 60_000,
  });
  useEffect(() => {
    const expired = () => client.setQueryData(["me"], null);
    window.addEventListener("pos:session-expired", expired);
    return () => window.removeEventListener("pos:session-expired", expired);
  }, [client]);
  if (user.isPending) return <Loading />;
  if (
    user.error &&
    (!(user.error instanceof ApiError) || user.error.status !== 401)
  )
    return (
      <div className="fatal">
        <h1>Cannot reach the retail service</h1>
        <ErrorNotice error={user.error} />
        <Button onClick={() => void user.refetch()}>Try again</Button>
      </div>
    );
  if (user.data?.passwordChangeRequired)
    return <PasswordChangePage user={user.data} />;
  return user.data ? <Workspace user={user.data} /> : <LoginPage />;
}
function Workspace({ user }: { user: User }) {
  const client = useQueryClient(),
    location = useLocation();
  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: () => api<Settings>("/api/settings"),
    staleTime: Infinity,
  });
  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => api<{ status: string }>("/actuator/health"),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const [flash, setFlash] = useState(""),
    [menu, setMenu] = useState(false),
    [logoutError, setLogoutError] = useState<Error | null>(null);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(""), 6000);
    return () => clearTimeout(timer);
  }, [flash]);
  if (settings.isPending) return <Loading />;
  if (!settings.data) return <ErrorNotice error={settings.error} />;
  const canReport = reports(user.role),
    canInventory = manages(user.role) || user.role === "INVENTORY",
    canSell = manages(user.role) || user.role === "CASHIER";
  const home = canReport ? "/dashboard" : canSell ? "/checkout" : "/inventory";
  const links = [
    {
      path: "/dashboard",
      label: "Overview",
      icon: LayoutDashboard,
      show: canReport,
    },
    {
      path: "/checkout",
      label: "Point of sale",
      icon: ScanBarcode,
      show: canSell,
    },
    { path: "/inventory", label: "Inventory", icon: Boxes, show: canInventory },
    {
      path: "/purchasing",
      label: "Purchasing",
      icon: ShoppingBag,
      show: canInventory,
    },
    {
      path: "/sales",
      label: "Sales & returns",
      icon: ReceiptText,
      show: canReport || canSell,
    },
    {
      path: "/till",
      label: "Cash & tills",
      icon: Wallet,
      show: canReport || canSell,
    },
    { path: "/reports", label: "Reports", icon: BarChart3, show: canReport },
    {
      path: "/team",
      label: "Team access",
      icon: UsersRound,
      show: user.role === "ADMIN",
    },
    {
      path: "/settings",
      label: "Workspace settings",
      icon: Settings2,
      show: true,
    },
  ];
  return (
    <WorkspaceContext.Provider
      value={{ user, settings: settings.data, notify: setFlash }}
    >
      <div className="workspace">
        <aside className={`sidebar ${menu ? "open" : ""}`}>
          <NavLink to={home} className="brand">
            <span className="brand-mark">m</span>
            <span>
              mogada<span className="brand-sub">RETAIL WORKSPACE</span>
            </span>
          </NavLink>
          <div className="store-switch">
            <span className="store-icon">
              <ShoppingBag size={18} />
            </span>
            <span>
              <strong>{settings.data.storeName}</strong>
              <small>Primary location</small>
            </span>
          </div>
          <div className="nav-caption">WORKSPACE</div>
          <nav>
            {links
              .filter((l) => l.show)
              .map((link) => (
                <NavLink
                  key={link.path}
                  to={link.path}
                  onClick={() => setMenu(false)}
                  className={({ isActive }) =>
                    `nav-link ${isActive ? "active" : ""}`
                  }
                >
                  <link.icon size={19} />
                  <span>{link.label}</span>
                </NavLink>
              ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="support-card">
              <CircleHelp size={20} />
              <strong>Made for your everyday.</strong>
              <p>
                Start a till, receive stock, and keep every transaction
                connected.
              </p>
              <NavLink to="/settings">
                Workspace details <ArrowUpRight size={14} />
              </NavLink>
            </div>
            <div className="sidebar-status">
              <span className="status-dot" /> Online-authoritative checkout
            </div>
          </div>
        </aside>
        {menu && (
          <button
            className="sidebar-overlay"
            aria-label="Close menu"
            onClick={() => setMenu(false)}
          />
        )}
        <div className="workspace-main">
          <header className="topbar">
            <div className="breadcrumbs">
              <Button
                variant="ghost"
                className="mobile-menu"
                aria-label="Open menu"
                onClick={() => setMenu(!menu)}
              >
                {menu ? <X size={20} /> : <Menu size={20} />}
              </Button>
              <span>Workspace</span>
              <span>/</span>
              <strong>
                {links.find((l) => l.path === location.pathname)?.label ??
                  "Overview"}
              </strong>
            </div>
            <div className="topbar-right">
              <span className="connection">
                <span
                  className="status-dot"
                  style={{
                    background:
                      health.data?.status === "UP" && !health.isError
                        ? undefined
                        : "#bd8b44",
                  }}
                />
                {health.isPending
                  ? "Checking service"
                  : health.data?.status === "UP" && !health.isError
                    ? "Connected"
                    : "Service unavailable"}
              </span>
              <span className="topbar-divider" />
              <div className="avatar">
                {user.displayName.slice(0, 2).toUpperCase()}
              </div>
              <div className="user-label">
                <strong>{user.displayName}</strong>
                <small>{user.role.toLowerCase().replace("_", " ")}</small>
              </div>
              <Button
                variant="ghost"
                aria-label="Sign out"
                onClick={() => {
                  void api("/api/auth/logout", { method: "POST" })
                    .then(() => {
                      client.removeQueries({
                        predicate: (query) => query.queryKey[0] !== "me",
                      });
                      client.setQueryData(["me"], null);
                    })
                    .catch((e: Error) => setLogoutError(e));
                }}
              >
                <LogOut size={18} />
              </Button>
            </div>
          </header>
          <main className="page">
            <ErrorNotice error={logoutError} />
            {flash && (
              <div className="toast" role="status">
                <CheckCircle2 size={18} />
                {flash}
                <button
                  onClick={() => setFlash("")}
                  aria-label="Dismiss notification"
                >
                  <X size={15} />
                </button>
              </div>
            )}
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route
                  path="/dashboard"
                  element={
                    canReport ? <Dashboard /> : <Navigate to={home} replace />
                  }
                />
                <Route
                  path="/checkout"
                  element={
                    canSell ? <Checkout /> : <Navigate to={home} replace />
                  }
                />
                <Route
                  path="/inventory"
                  element={
                    canInventory ? (
                      <Inventory />
                    ) : (
                      <Navigate to={home} replace />
                    )
                  }
                />
                <Route
                  path="/purchasing"
                  element={
                    canInventory ? (
                      <Purchasing />
                    ) : (
                      <Navigate to={home} replace />
                    )
                  }
                />
                <Route
                  path="/sales"
                  element={
                    canReport || canSell ? (
                      <Sales />
                    ) : (
                      <Navigate to={home} replace />
                    )
                  }
                />
                <Route
                  path="/till"
                  element={
                    canReport || canSell ? (
                      <Till />
                    ) : (
                      <Navigate to={home} replace />
                    )
                  }
                />
                <Route
                  path="/reports"
                  element={
                    canReport ? <Reports /> : <Navigate to={home} replace />
                  }
                />
                <Route
                  path="/team"
                  element={
                    user.role === "ADMIN" ? (
                      <Team />
                    ) : (
                      <Navigate to={home} replace />
                    )
                  }
                />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to={home} replace />} />
              </Routes>
            </Suspense>
            <footer className="page-footer">
              <span>Mogada POS · Built for better retail</span>
              <span>
                {settings.data.currency} · {settings.data.timeZone}
              </span>
            </footer>
          </main>
        </div>
      </div>
    </WorkspaceContext.Provider>
  );
}
