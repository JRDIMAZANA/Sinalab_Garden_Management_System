import "dotenv/config";
import jwt from "jsonwebtoken";
import * as userModel from "../models/userModel.js";
import ValidationError from "../utils/ValidationError.js";
import validator from "validator";
import bcrypt from "bcryptjs";

export const ALLOWED_SYSTEMS = ["admin", "cashier", "kitchen", "manager"];

export const doesUserExist = async (email) => {
  const existing = await userModel.findUserByEmail(email);
  return existing.length > 0
    ? { result: true, user: existing[0] }
    : { result: false, user: undefined };
};

export const createAccount = async (user) => {
  const name = String(user.name || "").trim();
  // Saved exactly as typed: the login must match it letter for letter.
  const email = String(user.email || "").trim();
  const password = String(user.password || "");
  const system = String(user.system || "").trim().toLowerCase();

  if (!name || !email || !password || !system) {
    throw new ValidationError(400, "Name, email, password, and system are required.");
  }
  if (!validator.isEmail(email)) {
    throw new ValidationError(400, "Please enter a valid email address.");
  }
  if (!ALLOWED_SYSTEMS.includes(system)) {
    throw new ValidationError(400, "Please select a valid system.");
  }
  if (password.length < 8) {
    throw new ValidationError(400, "Password must contain at least 8 characters.");
  }

  const duplicate = await userModel.findUserByEmailIgnoreCase(email);
  if (duplicate.length > 0) {
    throw new ValidationError(409, "An account with this email already exists.");
  }

  const hashPassword = await bcrypt.hash(password, 12);
  await userModel.insert(name, email, hashPassword, system);
  return { name, email, system };
};

export const listAccounts = async () => userModel.listUsers();

export const login = async ({ email: emailInput, password }) => {
  // No lowercasing: the email must match the saved one exactly, like the password.
  const email = String(emailInput || "").trim();
  if (!email || !password) {
    throw new ValidationError(400, "Email and password are required.");
  }

  const existing = await doesUserExist(email);
  if (!existing.result) {
    throw new ValidationError(401, "Invalid email or password.");
  }

  const account = existing.user;
  const isCorrectPassword = await bcrypt.compare(password, account.password);
  if (!isCorrectPassword) {
    throw new ValidationError(401, "Invalid email or password.");
  }

  if (!ALLOWED_SYSTEMS.includes(account.system)) {
    throw new ValidationError(403, "This account has not been assigned to a system. Contact the administrator.");
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not configured. Add it to backend/.env before starting the server.");
  }

  const user = {
    name: account.name,
    email: account.email,
    system: account.system,
  };
  const token = jwt.sign(user, secret, { expiresIn: "8h", subject: account.email });
  return { token, user };
};
