import pool from "../config/db.js";

export const insert = async (name, email, password, system) => {
  const [result] = await pool.query(
    "INSERT INTO `users` (`name`, `email`, `password`, `system`) VALUES (?, ?, ?, ?)",
    [name, email, password, system],
  );
  return result.insertId;
};

export const findUserByEmail = async (email) => {
  const [rows] = await pool.query(
    "SELECT `name`, `email`, `password`, `system` FROM `users` WHERE `email` = ? LIMIT 1",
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
