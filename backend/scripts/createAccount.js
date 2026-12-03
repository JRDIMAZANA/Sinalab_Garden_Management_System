import "dotenv/config";
import bcrypt from "bcryptjs";
import validator from "validator";
import pool from "../config/db.js";

const name = String(process.env.ACCOUNT_NAME || "").trim();
const email = String(process.env.ACCOUNT_EMAIL || "").trim();
const password = String(process.env.ACCOUNT_PASSWORD || "");
const system = String(process.env.ACCOUNT_SYSTEM || "")
  .trim()
  .toLowerCase();
const validSystems = ["admin", "cashier", "kitchen", "manager"];

try {
  if (
    !name ||
    !validator.isEmail(email) ||
    password.length < 8 ||
    !validSystems.includes(system)
  ) {
    throw new Error(
      "Set ACCOUNT_NAME, ACCOUNT_EMAIL, ACCOUNT_PASSWORD (at least 8 characters), and ACCOUNT_SYSTEM (admin, cashier, kitchen, or manager).",
    );
  }

  const [existing] = await pool.query(
    "SELECT 1 FROM `users` WHERE `email` = ? LIMIT 1",
    [email],
  );
  if (existing.length)
    throw new Error(`An account already exists for ${email}.`);

  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    "INSERT INTO `users` (`name`, `email`, `password`, `system`) VALUES (?, ?, ?, ?)",
    [name, email, hash, system],
  );
  console.log(`Created ${system} account for ${email}.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
