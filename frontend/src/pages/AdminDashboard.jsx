import { useCallback, useEffect, useState } from "react";
import { apiFetch, responseError } from "../auth/api.js";
import ProductCategoryManager from "../components/ProductCategoryManager.jsx";
import "../auth.css";

const SYSTEMS = [
  { value: "cashier", label: "Cashier" },
  { value: "kitchen", label: "Kitchen" },
  { value: "manager", label: "Manager" },
  { value: "admin", label: "Administrator" },
];

export default function AdminDashboard() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [system, setSystem] = useState("cashier");
  const [accounts, setAccounts] = useState([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [listError, setListError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingAccounts, setLoadingAccounts] = useState(true);

  const loadAccounts = useCallback(async () => {
    setListError("");
    try {
      const response = await apiFetch("/user/all");
      if (!response.ok)
        throw new Error(
          await responseError(response, "Unable to load accounts."),
        );
      const result = await response.json();
      setAccounts(Array.isArray(result.users) ? result.users : []);
    } catch (loadError) {
      setListError(loadError.message);
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadAccounts);
  }, [loadAccounts]);

  const createAccount = async (event) => {
    event.preventDefault();
    setSaving(true);
    setNotice("");
    setError("");
    try {
      const response = await apiFetch("/user/new", {
        method: "POST",
        body: JSON.stringify({ name, email, password, system }),
      });
      if (!response.ok)
        throw new Error(
          await responseError(response, "Unable to create account."),
        );
      setNotice(`Account created for ${name} with ${system} access.`);
      setName("");
      setEmail("");
      setPassword("");
      setSystem("cashier");
      await loadAccounts();
    } catch (createError) {
      setError(createError.message);
    } finally {
      setSaving(false);
    }
  };

  const roleLabel = (value) =>
    SYSTEMS.find((item) => item.value === value)?.label || value;

  return (
    <main className="admin-page">
      <section className="admin-heading">
        <p className="login-eyebrow">Administrator workspace</p>
        <h1>Account management</h1>
        <p>
          There are four access roles: Cashier, Kitchen, Manager, and
          Administrator. You can create as many user accounts as needed and
          assign each account one role.
        </p>
      </section>

      <section className="admin-card">
        <h2>Create a user account</h2>
        <form className="admin-form" onSubmit={createAccount}>
          <label htmlFor="user-name">Full name</label>
          <input
            id="user-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            required
          />
          <label htmlFor="user-email">Email address</label>
          <input
            id="user-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />
          <label htmlFor="user-password">Password</label>
          <input
            id="user-password"
            type="password"
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            required
          />
          <label htmlFor="user-system">Assign role / system</label>
          <select
            id="user-system"
            value={system}
            onChange={(event) => setSystem(event.target.value)}
          >
            {SYSTEMS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="auth-success" role="status">
              {notice}
            </p>
          )}
          <button type="submit" disabled={saving}>
            {saving ? "Creating…" : "Create account"}
          </button>
        </form>
      </section>

      <section className="admin-card admin-accounts-card">
        <div className="admin-accounts-heading">
          <h2>Registered accounts</h2>
          <button
            type="button"
            className="admin-refresh"
            onClick={loadAccounts}
            disabled={loadingAccounts}
          >
            Refresh
          </button>
        </div>
        {listError && (
          <p className="auth-error" role="alert">
            {listError}
          </p>
        )}
        {loadingAccounts ? (
          <p className="admin-empty">Loading accounts…</p>
        ) : accounts.length === 0 ? (
          <p className="admin-empty">No accounts found.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Assigned role</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => (
                  <tr key={account.email}>
                    <td>{account.name}</td>
                    <td>{account.email}</td>
                    <td>
                      <span className={`role-pill role-${account.system}`}>
                        {roleLabel(account.system)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ProductCategoryManager />
    </main>
  );
}
