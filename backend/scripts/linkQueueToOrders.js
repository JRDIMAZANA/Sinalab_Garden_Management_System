// One-time migration: links every kitchen queue row (orderqueue) to its order.
//
//   node scripts/linkQueueToOrders.js
//
// The queue only stored the daily number (orderNum = order_seq), which restarts
// every day, so old orders could not be matched to the kitchen. This adds an
// order_id column to orderqueue and fills it in for the rows that already exist.
// Safe to run more than once.
import "dotenv/config";
import pool from "../config/db.js";

try {
  const [columns] = await pool.query("SHOW COLUMNS FROM `orderqueue` LIKE 'order_id'");

  if (columns.length === 0) {
    await pool.query(
      "ALTER TABLE `orderqueue` ADD COLUMN `order_id` INT NULL, ADD INDEX `idx_orderqueue_order_id` (`order_id`)",
    );
    console.log("Added orderqueue.order_id");
  } else {
    console.log("orderqueue.order_id already exists");
  }

  // Voided orders had their queue row deleted, so they are left out of the match.
  const [orders] = await pool.query(
    `SELECT o.order_id, o.order_number, o.order_seq
     FROM orders o
     WHERE o.status <> 'VOIDED'
       AND NOT EXISTS (SELECT 1 FROM orderqueue q WHERE q.order_id = o.order_id)
     ORDER BY o.order_id`,
  );
  const [queueRows] = await pool.query(
    `SELECT orderId, orderNum, status
     FROM orderqueue
     WHERE order_id IS NULL
     ORDER BY orderId`,
  );

  const group = (rows, key) => {
    const map = new Map();
    for (const row of rows) {
      const k = Number(row[key]);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(row);
    }
    return map;
  };

  const ordersBySeq = group(orders, "order_seq");
  const queueBySeq = group(queueRows, "orderNum");

  let linked = 0;
  let unmatchedOrders = 0;
  let unmatchedQueue = 0;

  for (const seq of new Set([...ordersBySeq.keys(), ...queueBySeq.keys()])) {
    const orderList = ordersBySeq.get(seq) || [];
    const queueList = queueBySeq.get(seq) || [];
    const pairs = Math.min(orderList.length, queueList.length);

    // Line them up from the newest end: the latest order owns the latest queue row.
    for (let i = 1; i <= pairs; i += 1) {
      const order = orderList[orderList.length - i];
      const queue = queueList[queueList.length - i];
      await pool.query("UPDATE `orderqueue` SET `order_id` = ? WHERE `orderId` = ?", [
        order.order_id,
        queue.orderId,
      ]);
      console.log(`  ${order.order_number}  ->  kitchen: ${queue.status}`);
      linked += 1;
    }

    unmatchedOrders += orderList.length - pairs;
    unmatchedQueue += queueList.length - pairs;
  }

  console.log(
    `Linked ${linked}. Orders without a queue row: ${unmatchedOrders}. Queue rows without an order: ${unmatchedQueue}.`,
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
