import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../lib/demo-accounts";
import "./LoginPage.css";

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: string } | null)?.from &&
    (location.state as { from?: string }).from !== "/login"
      ? (location.state as { from: string }).from
      : "/";

  const [email, setEmail] = useState<string>(DEMO_ACCOUNTS[0].email);
  const [password, setPassword] = useState<string>(DEMO_PASSWORD);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <main className="session-loading">
        <div>
          <p className="brand-mark">Ajaia Task</p>
          <p className="muted">Preparing sign-in…</p>
        </div>
      </main>
    );
  }

  if (user) {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not sign in. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function signInAs(demoEmail: string) {
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    setError(null);
    setSubmitting(true);
    try {
      await login(demoEmail, DEMO_PASSWORD);
      navigate(from, { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not sign in. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login">
      <div className="login-frame">
        <section className="login-brand" aria-label="Product">
          <p className="brand-mark">Ajaia Task</p>
          <h1>Write together with clarity.</h1>
          <p className="brand-copy">
            A calm workspace for drafting, sharing, and revisiting team
            documents.
          </p>
        </section>

        <section className="login-panel" aria-label="Sign in">
          <header className="login-panel-header">
            <h2>Welcome back</h2>
            <p>Sign in to open your documents.</p>
          </header>

          <form className="login-form" onSubmit={handleSubmit}>
            <label>
              Email
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>

            {error ? <p className="form-error">{error}</p> : null}

            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? "Signing in…" : "Continue"}
            </button>
          </form>

          <div className="demo-block">
            <div className="demo-heading">
              <p className="demo-label">Try a demo account</p>
              <p className="demo-hint">Password: {DEMO_PASSWORD}</p>
            </div>
            <ul className="demo-list">
              {DEMO_ACCOUNTS.map((account) => (
                <li key={account.email}>
                  <button
                    type="button"
                    className="demo-chip"
                    disabled={submitting}
                    onClick={() => signInAs(account.email)}
                  >
                    <span className="demo-avatar" aria-hidden="true">
                      {initials(account.name)}
                    </span>
                    <span className="demo-text">
                      <span className="demo-name">{account.name}</span>
                      <span className="demo-email">{account.email}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}
