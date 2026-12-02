import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Boxes, ShieldCheck, ScanBarcode } from "lucide-react";
import { api } from "../../shared/api/client";
import { AppearanceSettings } from "../../shared/theme/AppearanceSettings";
import { Button, ErrorNotice, Field } from "../../shared/components/ui";
import type { User } from "../../shared/types/api";

export function LoginPage() {
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState("");
  const client = useQueryClient();
  const login = useMutation({
    mutationFn: () =>
      api<{ user: User }>("/api/auth/login", {
        method: "POST",
        body: { username, password, android: false },
      }),
    onSuccess: (result) => {
      client.removeQueries({
        predicate: (query) => query.queryKey[0] !== "me",
      });
      client.setQueryData(["me"], result.user);
    },
  });
  return (
    <main className="login-page">
      <div className="login-story">
        <a className="brand" href="/">
          <span className="brand-mark">m</span>
          <span>
            mogada<span className="brand-sub">RETAIL OPERATING SYSTEM</span>
          </span>
        </a>
        <div>
          <div className="eyebrow">LESS FRICTION. MORE POSSIBILITY.</div>
          <h1>
            A clear view of
            <br />
            every sale.
            <br />
            <em>And what's next.</em>
          </h1>
          <p>
            One connected workspace for your counter, your inventory, and the
            numbers that matter.
          </p>
          <div className="login-features">
            <span>
              <ScanBarcode size={20} /> Intuitive checkout
            </span>
            <span>
              <Boxes size={20} /> Stock you can trust
            </span>
            <span>
              <ShieldCheck size={20} /> Built for accountability
            </span>
          </div>
        </div>
        <small>Android + web. One source of truth.</small>
      </div>
      <div className="login-form-area">
        <form
          className="login-form"
          onSubmit={(event) => {
            event.preventDefault();
            login.mutate();
          }}
        >
          <BadgeLine />
          <h2>Welcome back.</h2>
          <p>Sign in to your retail workspace.</p>
          <AppearanceSettings />
          <ErrorNotice error={login.error} />
          <Field label="Username">
            <input
              autoComplete="username"
              autoFocus
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Your username"
              maxLength={50}
            />
          </Field>
          <Field label="Password">
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Your password"
              maxLength={128}
            />
          </Field>
          <Button type="submit" busy={login.isPending}>
            Sign in to workspace <ArrowRight size={18} />
          </Button>
          <small className="login-help">
            First time here? Use the owner account configured when the server
            was started. Forgotten your password? Ask an administrator for a
            temporary password, valid for 24 hours. You must choose a new
            password at sign-in.
          </small>
        </form>
        <div className="login-bottom">
          Secure access · Individual accounts · Auditable actions
        </div>
      </div>
    </main>
  );
}
function BadgeLine() {
  return (
    <div className="login-badge">
      <span className="status-dot" /> YOUR STORE, CONNECTED
    </div>
  );
}
