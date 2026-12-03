import pool from "../config/db.js";

export const insert = async (name, email, password, system) => {
  const [result] = await pool.query(
    "INSERT INTO `users` (`name`, `email`, `password`, `system`) VALUES (?, ?, ?, ?)",
    [name, email, password, system],
  );
  return result.insertId;
};

// Exact match, uppercase and lowercase letters count (used for login).
// BINARY overrides MySQL's default case-insensitive comparison.
export const findUserByEmail = async (email) => {
  const [rows] = await pool.query(
    "SELECT `name`, `email`, `password`, `system` FROM `users` WHERE BINARY `email` = ? LIMIT 1",
    [email],
  );
  return rows;
};

export const findUserByEmailIgnoreCase = async (email) => {
  const [rows] = await pool.query(
    "SELECT `email` FROM `users` WHERE LOWER(`email`) = LOWER(?) LIMIT 1",
    [email],
  );
  return rows;
};

export const listUsers = async () => {
  const [rows] = await pool.query(
    "SELECT `name`, `email`, `system` FROM `users` ORDER BY `name` ASC, `email` ASC",
  );
  return rows;
};
