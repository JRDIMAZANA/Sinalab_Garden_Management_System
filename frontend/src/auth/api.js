const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set("Accept", "application/json");

  const hasBody = options.body !== undefined && options.body !== null;
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  if (hasBody && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const token = localStorage.getItem("sinalab_token");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (response.status === 401 && !path.endsWith("/login")) {
    localStorage.removeItem("sinalab_token");
    window.dispatchEvent(new Event("sinalab:unauthorized"));
  }
  return response;
}

export function getSystemPath(system) {
  const paths = {
    admin: "/admin",
    cashier: "/cashier",
    kitchen: "/kitchen",
    manager: "/manager",
  };
  return paths[system] || "/login";
}

export async function responseError(response, fallback = "The request could not be completed.") {
  try {
    const body = await response.json();
    return body.error || body.message || fallback;
  } catch {
    return fallback;
  }
}
