import jwt from "jsonwebtoken";

const VALID_SYSTEMS = new Set(["admin", "cashier", "kitchen", "manager"]);

export function authenticateToken(req, res, next) {
  const authorization = req.headers.authorization || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Please log in to access this resource." });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.error("JWT_SECRET is not configured.");
    return res.status(500).json({ error: "Authentication is not configured on the server." });
  }

  try {
    const decoded = jwt.verify(token, secret);
    if (!decoded.email || !VALID_SYSTEMS.has(decoded.system)) {
      return res.status(401).json({ error: "Invalid login session." });
    }

    req.user = {
      name: decoded.name,
      email: decoded.email,
      system: decoded.system,
    };
    return next();
  } catch {
    return res.status(401).json({ error: "Your session has expired. Please log in again." });
  }
}

export function authorizeSystem(...allowedSystems) {
  return (req, res, next) => {
    if (!req.user || !allowedSystems.includes(req.user.system)) {
      return res.status(403).json({
        error: "You do not have permission to access this system.",
        allowedSystems,
      });
    }
    return next();
  };
}
