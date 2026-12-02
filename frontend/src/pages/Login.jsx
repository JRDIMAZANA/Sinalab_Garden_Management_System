import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { getSystemPath } from "../auth/api.js";
import "../auth.css";

export default function Login() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <div className="auth-loading">Loading…</div>;
  if (user?.system) return <Navigate to={getSystemPath(user.system)} replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const account = await login(email, password);
      if (!account?.system) {
        throw new Error(
          "Your account does not have an assigned system. Please contact the administrator.",
        );
      }
      navigate(getSystemPath(account.system), { replace: true });
    } catch (loginError) {
      setError(loginError.message || "Unable to log in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-mark" aria-hidden="true">
          SG
        </div>
        <p className="login-eyebrow">Sinalab Garden Management System</p>
        <h1>Welcome back</h1>
        <p className="login-description">
          Sign in with your assigned account. You will be directed to your
          authorized system.
        </p>

        <form onSubmit={handleSubmit} className="login-form">
          <label htmlFor="login-email">Email address</label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
            required
          />
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            required
          />
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={submitting}>
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="login-footer">
          Access is controlled by the system assigned to your account.
        </p>
      </section>
    </main>
  );
}
