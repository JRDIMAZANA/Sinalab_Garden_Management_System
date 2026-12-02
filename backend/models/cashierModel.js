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

// ---------- Checkout helpers (all accept a transaction connection) ----------

export async function findCartItemsForUpdate(connection) {
  const [rows] = await connection.query(
    `SELECT
       c.product_id,
       p.product,
       c.unit_price AS price,
       c.quantity,
       c.unit_price * c.quantity AS line_total
     FROM cart_items c
     JOIN cashierproduct p ON p.product_id = c.product_id
     ORDER BY c.added_at, c.cart_item_id
     FOR UPDATE`,
  );
  return rows;
}

export async function findOrderByIdempotencyKey(connection, idempotencyKey) {
  const [rows] = await connection.query(
    "SELECT * FROM orders WHERE idempotency_key = ?",
    [idempotencyKey],
  );
  return rows[0] || null;
}

export async function findOrderItems(connection, orderId) {
  const [rows] = await connection.query(
    `SELECT
       product_id,
       product_name AS product,
       unit_price AS price,
       quantity,
       line_total
     FROM order_items
     WHERE order_id = ?
     ORDER BY order_item_id`,
    [orderId],
  );
  return rows;
}

export async function findNextOrderSequence(connection, orderDate) {
  const [rows] = await connection.query(
    `SELECT order_seq
     FROM orders
     WHERE order_date = ?
     ORDER BY order_seq DESC
     LIMIT 1
     FOR UPDATE`,
    [orderDate],
  );

  return rows.length > 0 ? Number(rows[0].order_seq) + 1 : 1;
}

export async function insertOrder(connection, order) {
  const [result] = await connection.query(
    `INSERT INTO orders
       (order_number, order_date, order_seq, status, subtotal, total, idempotency_key)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      order.order_number,
      order.order_date,
      order.order_seq,
      order.status,
      order.subtotal,
      order.total,
      order.idempotency_key,
    ],
  );
  return result.insertId;
}

export async function insertOrderItems(connection, orderId, items) {
  if (items.length === 0) return;

  const values = items.map((item) => [
    orderId,
    item.product_id,
    item.product,
    item.price,
    item.quantity,
    item.line_total,
  ]);

  await connection.query(
    `INSERT INTO order_items
       (order_id, product_id, product_name, unit_price, quantity, line_total)
     VALUES ?`,
    [values],
  );
}

export async function insertQueueEntry(connection, entry) {
  const [result] = await connection.query(
    `INSERT INTO orderqueue
       (orderNum, tableNum, orderList, status, method)
     VALUES (?, ?, ?, ?, ?)`,
    [
      entry.orderNum,
      entry.tableNum,
      entry.orderList,
      entry.status,
      entry.method,
    ],
  );
  return result.insertId;
}

export async function findQueueEntryByOrderNum(connection, orderNum) {
  const [rows] = await connection.query(
    "SELECT * FROM orderqueue WHERE orderNum = ? ORDER BY orderId DESC LIMIT 1",
    [orderNum],
  );
  return rows[0] || null;
}

export async function insertTransactionLog(connection, log) {
  await connection.query(
    `INSERT INTO transaction_logs
       (order_id, order_number, event, details)
     VALUES (?, ?, ?, ?)`,
    [log.order_id, log.order_number, log.event, log.details],
  );
}

export async function clearCart(connection) {
  await connection.query("DELETE FROM cart_items");
}

// ---------- Order history and voiding (2.2.2) ----------

export async function findOrders(status = "", limit = 50) {
  const params = [];
  let where = "";

  if (status) {
    where = "WHERE status = ?";
    params.push(status);
  }

  params.push(limit);

  const [rows] = await pool.query(
    `SELECT order_id, order_number, order_date, order_seq, status, subtotal, total
     FROM orders
     ${where}
     ORDER BY order_id DESC
     LIMIT ?`,
    params,
  );
  return rows;
}

export async function findOrderItemsByOrderIds(orderIds) {
  if (orderIds.length === 0) return [];

  const [rows] = await pool.query(
    `SELECT
       order_id,
       product_id,
       product_name AS product,
       unit_price AS price,
       quantity,
       line_total
     FROM order_items
     WHERE order_id IN (?)
     ORDER BY order_item_id`,
    [orderIds],
  );
  return rows;
}

export async function findOrderByIdForUpdate(connection, orderId) {
  const [rows] = await connection.query(
    "SELECT * FROM orders WHERE order_id = ? FOR UPDATE",
    [orderId],
  );
  return rows[0] || null;
}

export async function updateOrderStatus(connection, orderId, status) {
  const [result] = await connection.query(
    "UPDATE orders SET status = ? WHERE order_id = ?",
    [status, orderId],
  );
  return result.affectedRows;
}

export async function deleteQueueEntry(connection, queueOrderId) {
  await connection.query("DELETE FROM orderqueue WHERE orderId = ?", [
    queueOrderId,
  ]);
}

// ---------- Follow-up orders (2.2.3) ----------

// Adds to an existing line of the same product and price.
// Returns 0 when there is no such line yet (caller inserts a new one).
export async function addToOrderItem(connection, orderId, item) {
  const [result] = await connection.query(
    `UPDATE order_items
     SET quantity = quantity + ?, line_total = line_total + ?
     WHERE order_id = ? AND product_id = ? AND unit_price = ?`,
    [item.quantity, item.line_total, orderId, item.product_id, item.price],
  );
  return result.affectedRows;
}

export async function updateOrderTotals(connection, orderId, subtotal, total) {
  await connection.query(
    "UPDATE orders SET subtotal = ?, total = ? WHERE order_id = ?",
    [subtotal, total, orderId],
  );
}

export async function updateQueueOrderList(
  connection,
  queueOrderId,
  orderList,
) {
  await connection.query(
    "UPDATE orderqueue SET orderList = ? WHERE orderId = ?",
    [orderList, queueOrderId],
  );
}
