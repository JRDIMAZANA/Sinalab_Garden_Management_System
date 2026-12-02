import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";
import { getSystemPath } from "./api.js";
import "../auth.css";

const VALID_SYSTEMS = new Set(["admin", "cashier", "kitchen", "manager"]);

function hasValidSystem(user) {
  return Boolean(
    user && typeof user.system === "string" && VALID_SYSTEMS.has(user.system),
  );
}

function SessionBar() {
  const { user, logout } = useAuth();
  if (!hasValidSystem(user)) return null;

  const systemLabel = `${user.system.charAt(0).toUpperCase()}${user.system.slice(1)} System`;
  return (
    <div className="session-bar">
      <div>
        <strong>{user.name}</strong>
        <span>
          {user.email} · {systemLabel}
        </span>
      </div>
      <button type="button" onClick={logout}>
        Sign out
      </button>
    </div>
  );
}

export default function ProtectedRoute({ system, children }) {
  const { user, loading } = useAuth();

  if (loading)
    return <div className="auth-loading">Checking your session…</div>;
  if (!hasValidSystem(user)) return <Navigate to="/login" replace />;
  if (user.system !== system)
    return <Navigate to={getSystemPath(user.system)} replace />;

  return (
    <>
      <SessionBar />
      {children}
    </>
  );
}

export function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading)
    return <div className="auth-loading">Checking your session…</div>;
  if (!hasValidSystem(user)) return <Navigate to="/login" replace />;
  if (user.system !== "admin")
    return <Navigate to={getSystemPath(user.system)} replace />;
  return (
    <>
      <SessionBar />
      {children}
    </>
  );
}

export function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <div className="auth-loading">
        Loading Sinalab Garden Management System…
      </div>
    );
  return (
    <Navigate
      to={hasValidSystem(user) ? getSystemPath(user.system) : "/login"}
      replace
    />
  );
}
