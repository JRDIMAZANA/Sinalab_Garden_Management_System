import pool from "../config/db.js";

// ---------- Categories ----------

export async function listCategories() {
  const [rows] = await pool.query(
    `SELECT c.category_id, c.name, COUNT(p.product_id) AS product_count
     FROM categories c
     LEFT JOIN cashierproduct p ON p.category = c.name
     GROUP BY c.category_id, c.name
     ORDER BY c.category_id`,
  );
  return rows;
}

export async function findCategoryByName(name) {
  const [rows] = await pool.query(
    "SELECT category_id, name FROM categories WHERE name = ? LIMIT 1",
    [name],
  );
  return rows[0] || null;
}

export async function insertCategory(name) {
  const [result] = await pool.query(
    "INSERT INTO categories (name) VALUES (?)",
    [name],
  );
  return result.insertId;
}

export async function findCategoryByIdForUpdate(connection, categoryId) {
  const [rows] = await connection.query(
    "SELECT category_id, name FROM categories WHERE category_id = ? FOR UPDATE",
    [categoryId],
  );
  return rows[0] || null;
}

export async function countProductsInCategory(connection, name) {
  const [rows] = await connection.query(
    "SELECT COUNT(*) AS total FROM cashierproduct WHERE category = ?",
    [name],
  );
  return Number(rows[0].total);
}

export async function deleteCategory(connection, categoryId) {
  const [result] = await connection.query(
    "DELETE FROM categories WHERE category_id = ?",
    [categoryId],
  );
  return result.affectedRows;
}

// ---------- Products ----------

export async function listProducts() {
  const [rows] = await pool.query(
    `SELECT product_id, product, category, price, imageurl
     FROM cashierproduct
     ORDER BY product_id`,
  );
  return rows;
}

export async function findProductByName(name) {
  const [rows] = await pool.query(
    "SELECT product_id FROM cashierproduct WHERE product = ? LIMIT 1",
    [name],
  );
  return rows[0] || null;
}

export async function insertProduct({ product, category, price, imageurl }) {
  const [result] = await pool.query(
    "INSERT INTO cashierproduct (product, category, price, imageurl) VALUES (?, ?, ?, ?)",
    [product, category, price, imageurl],
  );
  return result.insertId;
}

export async function findProductByIdForUpdate(connection, productId) {
  const [rows] = await connection.query(
    "SELECT product_id, product FROM cashierproduct WHERE product_id = ? FOR UPDATE",
    [productId],
  );
  return rows[0] || null;
}

// Items sitting in the (shared) cart must go first so the product can be removed.
export async function deleteCartItemsByProduct(connection, productId) {
  await connection.query("DELETE FROM cart_items WHERE product_id = ?", [
    productId,
  ]);
}

export async function deleteProduct(connection, productId) {
  const [result] = await connection.query(
    "DELETE FROM cashierproduct WHERE product_id = ?",
    [productId],
  );
  return result.affectedRows;
}

// ---------- Edit helpers ----------

export async function findCategoryByNameExcluding(name, categoryId) {
  const [rows] = await pool.query(
    "SELECT category_id FROM categories WHERE name = ? AND category_id <> ? LIMIT 1",
    [name, categoryId],
  );
  return rows[0] || null;
}

export async function renameCategory(connection, categoryId, name) {
  await connection.query(
    "UPDATE categories SET name = ? WHERE category_id = ?",
    [name, categoryId],
  );
}

// Products keep the category name as text, so they must follow a rename.
export async function moveProductsToCategory(connection, oldName, newName) {
  await connection.query(
    "UPDATE cashierproduct SET category = ? WHERE category = ?",
    [newName, oldName],
  );
}

export async function findProductByNameExcluding(name, productId) {
  const [rows] = await pool.query(
    "SELECT product_id FROM cashierproduct WHERE product = ? AND product_id <> ? LIMIT 1",
    [name, productId],
  );
  return rows[0] || null;
}

export async function updateProduct(
  connection,
  productId,
  { product, category, price, imageurl },
) {
  await connection.query(
    `UPDATE cashierproduct
     SET product = ?, category = ?, price = ?, imageurl = ?
     WHERE product_id = ?`,
    [product, category, price, imageurl, productId],
  );
}
