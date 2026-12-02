/* eslint react-refresh/only-export-components: off */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch, responseError } from "./api.js";

const AuthContext = createContext(null);
const VALID_SYSTEMS = new Set(["admin", "cashier", "kitchen", "manager"]);

function normalizeUser(candidate) {
  if (!candidate || typeof candidate !== "object") return null;

  const email = String(candidate.email || "").trim().toLowerCase();
  const system = String(candidate.system || "").trim().toLowerCase();
  if (!email || !VALID_SYSTEMS.has(system)) return null;

  return {
    name: String(candidate.name || email),
    email,
    system,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("sinalab_token")));

  const logout = useCallback(() => {
    localStorage.removeItem("sinalab_token");
    setUser(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      localStorage.removeItem("sinalab_token");
      setUser(null);
      setLoading(false);
    };
    window.addEventListener("sinalab:unauthorized", handleUnauthorized);

    const token = localStorage.getItem("sinalab_token");
    if (!token) {
      setLoading(false);
      return () => window.removeEventListener("sinalab:unauthorized", handleUnauthorized);
    }

    apiFetch("/user/me")
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response, "Session expired."));
        const result = await response.json();
        const currentUser = normalizeUser(result?.user);
        if (!currentUser) {
          throw new Error("The API did not return a valid user and assigned system. Please sign in again and verify the backend version.");
        }
        setUser(currentUser);
      })
      .catch(() => logout())
      .finally(() => setLoading(false));

    return () => window.removeEventListener("sinalab:unauthorized", handleUnauthorized);
  }, [logout]);

  const login = useCallback(async (email, password) => {
    const response = await apiFetch("/user/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Unable to log in.");

    const currentUser = normalizeUser(result?.user);
    if (!result?.token || !currentUser) {
      localStorage.removeItem("sinalab_token");
      setUser(null);
      throw new Error(
        "The login API response is missing the user or assigned system. Update/restart the Sinalab backend so /user/login returns { token, user: { name, email, system } }.",
      );
    }

    localStorage.setItem("sinalab_token", result.token);
    setUser(currentUser);
    return currentUser;
  }, []);

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
