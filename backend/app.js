import "dotenv/config";
import express from "express";
import cors from "cors";
import cashierRoutes from "./routes/cashierRoutes.js";
import queueRoutes from "./routes/queueRoutes.js";
import employeeRoutes from "./routes/employeeRoutes.js";
import employeeAccountRoutes from "./routes/employeeAccountRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import adminProductRoutes from "./routes/adminProductRoutes.js";
import { authenticateToken, authorizeSystem } from "./services/authServices.js";

const app = express();
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim());

app.use(cors({ origin: allowedOrigins, credentials: false }));
app.use(express.json({ limit: "1mb" }));

// Authentication endpoints are public only for login. Account creation is admin-only.
app.use("/user", userRoutes);

// Each API is protected on the server, not only by frontend navigation.
app.use(
  "/cashier",
  authenticateToken,
  authorizeSystem("cashier"),
  cashierRoutes,
);
app.use(
  "/orderqueue",
  authenticateToken,
  authorizeSystem("kitchen"),
  queueRoutes,
);
app.use(
  "/employee",
  authenticateToken,
  authorizeSystem("manager"),
  employeeRoutes,
);
app.use(
  "/employee-account",
  authenticateToken,
  authorizeSystem("manager"),
  employeeAccountRoutes,
);

// Admin-only: add/remove products and categories.
app.use(
  "/admin",
  authenticateToken,
  authorizeSystem("admin"),
  adminProductRoutes,
);

app.get("/health", (_req, res) =>
  res
    .status(200)
    .json({ success: true, service: "Sinalab Garden Management System API" }),
);

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Sinalab API listening on port ${port}...`);
  if (!process.env.JWT_SECRET) {
    console.warn(
      "WARNING: JWT_SECRET is missing. Add a strong secret to backend/.env before logging in.",
    );
  }
});
