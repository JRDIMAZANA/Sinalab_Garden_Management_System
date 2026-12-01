import pool from "../config/db.js";

const MENU_COLUMNS = "product_id, product, category, price, imageurl";

export async function findMenuItems(search = "") {
  const term = String(search || "").trim();

  if (!term) {
    const [rows] = await pool.query(
      `SELECT ${MENU_COLUMNS} FROM cashierproduct ORDER BY product`,
    );
    return rows;
  }

  const like = `%${term}%`;
  const [rows] = await pool.query(
    `SELECT ${MENU_COLUMNS}
     FROM cashierproduct
     WHERE product LIKE ? OR category LIKE ?
     ORDER BY product`,
    [like, like],
  );
  return rows;
}

export async function findProductById(productId) {
  const [rows] = await pool.query(
    `SELECT ${MENU_COLUMNS} FROM cashierproduct WHERE product_id = ?`,
    [productId],
  );
  return rows[0] || null;
}

export async function findCartItems() {
  const [rows] = await pool.query(
    `SELECT
       c.product_id,
       p.product,
       p.category,
       c.unit_price AS price,
       c.quantity,
       c.unit_price * c.quantity AS line_total,
       p.imageurl AS image
     FROM cart_items c
     JOIN cashierproduct p ON p.product_id = c.product_id
     ORDER BY c.added_at, c.cart_item_id`,
  );
  return rows;
}

export async function insertCartItem(productId, quantity, unitPrice) {
  await pool.query(
    `INSERT INTO cart_items (product_id, quantity, unit_price)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE
       quantity = quantity + VALUES(quantity),
       unit_price = VALUES(unit_price)`,
    [productId, quantity, unitPrice],
  );
}

export async function updateCartItemQuantity(productId, quantity, unitPrice) {
  const [result] = await pool.query(
    "UPDATE cart_items SET quantity = ?, unit_price = ? WHERE product_id = ?",
    [quantity, unitPrice, productId],
  );
  return result.affectedRows;
}

export async function deleteCartItem(productId) {
  const [result] = await pool.query(
    "DELETE FROM cart_items WHERE product_id = ?",
    [productId],
  );
  return result.affectedRows;
}
