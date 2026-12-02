import pool from "../config/db.js";
import * as cashierModel from "../models/cashierModel.js";
import ValidationError from "../utils/ValidationError.js";

const ORDER_METHODS = ["dine in", "take out"];

function toMoney(value) {
  return Math.round(Number(value || 0) * 100) / 100;
}

function parseProductId(value) {
  const productId = Number(value);
  if (!Number.isInteger(productId) || productId <= 0) {
    throw new ValidationError(400, "A valid product id is required!");
  }
  return productId;
}

function parseQuantity(value, { allowZero = false } = {}) {
  const quantity = Number(value);
  const minimum = allowZero ? 0 : 1;

  if (!Number.isInteger(quantity) || quantity < minimum) {
    throw new ValidationError(
      400,
      allowZero
        ? "Quantity must be zero or a positive whole number!"
        : "Quantity must be a positive whole number!",
    );
  }

  return quantity;
}

function parseIdempotencyKey(value) {
  if (value === undefined || value === null || value === "") return null;

  const key = String(value).trim();
  if (key.length > 64) {
    throw new ValidationError(
      400,
      "Idempotency key must be 64 characters or less!",
    );
  }

  return key || null;
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildOrderNumber(orderDate, orderSeq) {
  return `${orderDate.replaceAll("-", "")}-${String(orderSeq).padStart(4, "0")}`;
}

function mapMenuRow(row) {
  return {
    product_id: Number(row.product_id),
    product: row.product,
    category: row.category,
    price: toMoney(row.price),
    image: row.imageurl,
  };
}

function mapCartRow(row) {
  const price = toMoney(row.price);
  const quantity = Number(row.quantity);

  return {
    product_id: Number(row.product_id),
    product: row.product,
    category: row.category,
    price,
    quantity,
    line_total:
      row.line_total !== undefined
        ? toMoney(row.line_total)
        : toMoney(price * quantity),
    image: row.image,
  };
}

function groupCartRows(rows) {
  const items = rows.map(mapCartRow);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = toMoney(
    items.reduce((sum, item) => sum + Math.round(item.line_total * 100), 0) /
      100,
  );

  return { items, itemCount, subtotal, total: subtotal };
}

function mapOrder(order, items, queueEntry = null) {
  return {
    order_id: Number(order.order_id),
    order_number: order.order_number,
    order_seq: Number(order.order_seq),
    status: order.status,
    subtotal: toMoney(order.subtotal),
    total: toMoney(order.total),
    tableNum: queueEntry ? Number(queueEntry.tableNum) : null,
    method: queueEntry ? queueEntry.method : null,
    items: items.map((item) => ({
      product_id: Number(item.product_id),
      product: item.product,
      price: toMoney(item.price),
      quantity: Number(item.quantity),
      line_total: toMoney(item.line_total),
    })),
  };
}

export const fetchAllMenu = async (search = "") => {
  const menuItems = await cashierModel.findMenuItems(search);
  return menuItems.map(mapMenuRow);
};

export const fetchCategories = async () => {
  const rows = await cashierModel.findCategories();
  return rows.map((row) => ({
    category_id: Number(row.category_id),
    name: row.name,
  }));
};

export const fetchCart = async () => {
  const rows = await cashierModel.findCartItems();
  return groupCartRows(rows);
};

export const addToCart = async (payload = {}) => {
  const productId = parseProductId(payload.id);
  const quantity = parseQuantity(payload.quantity ?? 1);
  const product = await cashierModel.findProductById(productId);

  if (!product) {
    throw new ValidationError(404, "Product does not exist!");
  }

  await cashierModel.insertCartItem(productId, quantity, product.price);
  return fetchCart();
};

export const updateCartItem = async (payload = {}) => {
  const productId = parseProductId(payload.id);
  const quantity = parseQuantity(payload.quantity, { allowZero: true });

  if (quantity === 0) {
    await cashierModel.deleteCartItem(productId);
    return fetchCart();
  }

  const product = await cashierModel.findProductById(productId);

  if (!product) {
    throw new ValidationError(404, "Product does not exist!");
  }

  const updated = await cashierModel.updateCartItemQuantity(
    productId,
    quantity,
    product.price,
  );

  if (updated === 0) {
    throw new ValidationError(404, "Product is not in the cart!");
  }

  return fetchCart();
};

export const removeCartItem = async (productIdInput) => {
  const productId = parseProductId(productIdInput);
  await cashierModel.deleteCartItem(productId);
  return fetchCart();
};

export const checkout = async (payload = {}) => {
  const method = String(payload.method || "")
    .trim()
    .toLowerCase();

  if (!ORDER_METHODS.includes(method)) {
    throw new ValidationError(
      400,
      "Order method must be either 'dine in' or 'take out'!",
    );
  }

  let tableNum = 0;

  if (method === "dine in") {
    tableNum = Number(payload.tableNum);

    if (!Number.isInteger(tableNum) || tableNum <= 0) {
      throw new ValidationError(
        400,
        "A table number is required for dine in orders!",
      );
    }
  }

  const idempotencyKey = parseIdempotencyKey(payload.idempotencyKey);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    if (idempotencyKey) {
      const existingOrder = await cashierModel.findOrderByIdempotencyKey(
        connection,
        idempotencyKey,
      );

      if (existingOrder) {
        const existingItems = await cashierModel.findOrderItems(
          connection,
          existingOrder.order_id,
        );
        const queueEntry = await cashierModel.findQueueEntryByOrderNum(
          connection,
          existingOrder.order_seq,
          existingOrder.order_id,
        );

        await connection.commit();
        return {
          replayed: true,
          order: mapOrder(existingOrder, existingItems, queueEntry),
        };
      }
    }

    const cartRows = await cashierModel.findCartItemsForUpdate(connection);
    const cart = groupCartRows(cartRows);

    if (cart.items.length === 0) {
      throw new ValidationError(400, "Your cart is empty!");
    }

    const orderDate = formatDate(new Date());
    const orderSeq = await cashierModel.findNextOrderSequence(
      connection,
      orderDate,
    );
    const orderNumber = buildOrderNumber(orderDate, orderSeq);

    const orderId = await cashierModel.insertOrder(connection, {
      order_number: orderNumber,
      order_date: orderDate,
      order_seq: orderSeq,
      status: "QUEUED",
      subtotal: cart.subtotal,
      total: cart.total,
      idempotency_key: idempotencyKey,
    });

    await cashierModel.insertOrderItems(connection, orderId, cart.items);

    const orderList = cart.items
      .map((item) => `${item.quantity}x ${item.product}`)
      .join(", ");

    await cashierModel.insertQueueEntry(connection, {
      orderNum: orderSeq,
      order_id: orderId,
      tableNum,
      orderList,
      status: "pending",
      method,
    });

    await cashierModel.insertTransactionLog(connection, {
      order_id: orderId,
      order_number: orderNumber,
      event: "ORDER_CREATED",
      details: JSON.stringify({
        itemCount: cart.itemCount,
        subtotal: cart.subtotal,
        total: cart.total,
        method,
        tableNum,
      }),
    });

    await cashierModel.clearCart(connection);
    await connection.commit();

    return {
      replayed: false,
      order: {
        order_id: orderId,
        order_number: orderNumber,
        order_seq: orderSeq,
        status: "QUEUED",
        subtotal: cart.subtotal,
        total: cart.total,
        tableNum,
        method,
        items: cart.items,
      },
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

// ---------- Order history and voiding (2.2.2) ----------

const HISTORY_STATUSES = ["QUEUED", "VOIDED"];

function parseOrderId(value) {
  const orderId = Number(value);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    throw new ValidationError(400, "A valid order id is required!");
  }
  return orderId;
}

function parseHistoryStatus(value) {
  const status = String(value || "")
    .trim()
    .toUpperCase();
  if (!status || status === "ALL") return "";

  if (!HISTORY_STATUSES.includes(status)) {
    throw new ValidationError(
      400,
      "Status filter must be QUEUED, VOIDED or ALL!",
    );
  }
  return status;
}

function parseHistoryLimit(value) {
  if (value === undefined || value === null || value === "") return 50;

  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
    throw new ValidationError(
      400,
      "Limit must be a whole number from 1 to 200!",
    );
  }
  return limit;
}

function parseVoidReason(value) {
  const reason = String(value || "").trim();

  if (!reason) {
    throw new ValidationError(400, "A reason is required to void an order!");
  }
  if (reason.length > 255) {
    throw new ValidationError(400, "Reason must be 255 characters or less!");
  }
  return reason;
}

// What the cashier sees on each order: QUEUED while the kitchen has not
// started, then PREPARING / TO SERVE / COMPLETED, or VOIDED.
function historyStage(order) {
  if (order.status === "VOIDED") return "VOIDED";
  const kitchen = String(order.kitchen_status || "")
    .trim()
    .toLowerCase();
  if (!kitchen || kitchen === "pending") return order.status;
  return kitchen.toUpperCase();
}

export const fetchOrderHistory = async (query = {}) => {
  const status = parseHistoryStatus(query.status);
  const limit = parseHistoryLimit(query.limit);

  const orders = await cashierModel.findOrders(
    status,
    limit,
    formatDate(new Date()),
  );
  const itemRows = await cashierModel.findOrderItemsByOrderIds(
    orders.map((order) => order.order_id),
  );

  const itemsByOrder = new Map();
  for (const item of itemRows) {
    const list = itemsByOrder.get(item.order_id) || [];
    list.push(item);
    itemsByOrder.set(item.order_id, list);
  }

  return orders.map((order) => ({
    ...mapOrder(order, itemsByOrder.get(order.order_id) || []),
    stage: historyStage(order),
    order_date: order.order_date,
  }));
};

// Only orders that are still "QUEUED" can be voided. Once the kitchen has
// started on it (status or queue entry no longer pending) it is locked.
export const voidOrder = async (orderIdInput, payload = {}) => {
  const orderId = parseOrderId(orderIdInput);
  const reason = parseVoidReason(payload.reason);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const order = await cashierModel.findOrderByIdForUpdate(
      connection,
      orderId,
    );

    if (!order) {
      throw new ValidationError(404, "Order does not exist!");
    }

    if (order.status === "VOIDED") {
      throw new ValidationError(409, "Order is already voided!");
    }

    if (order.status !== "QUEUED") {
      throw new ValidationError(
        409,
        "Only QUEUED orders can be voided. This order is already being prepared!",
      );
    }

    const queueEntry = await cashierModel.findQueueEntryByOrderNum(
      connection,
      order.order_seq,
      order.order_id,
    );

    if (queueEntry && String(queueEntry.status).toLowerCase() !== "pending") {
      throw new ValidationError(
        409,
        "Only QUEUED orders can be voided. This order is already being prepared!",
      );
    }

    await cashierModel.updateOrderStatus(connection, orderId, "VOIDED");

    // Take it off the kitchen queue so it is no longer prepared
    if (queueEntry) {
      await cashierModel.deleteQueueEntry(connection, queueEntry.orderId);
    }

    await cashierModel.insertTransactionLog(connection, {
      order_id: orderId,
      order_number: order.order_number,
      event: "ORDER_VOIDED",
      details: JSON.stringify({ reason, previousStatus: "QUEUED" }),
    });

    const items = await cashierModel.findOrderItems(connection, orderId);

    await connection.commit();

    return {
      order: mapOrder({ ...order, status: "VOIDED" }, items),
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

// ---------- Follow-up orders (2.2.3) ----------

// Moves whatever is in the cart onto an order that is still "QUEUED".
// Same product and price merges into the existing line; anything new is
// added as a new line. Totals and the kitchen queue are updated together.
export const addFollowUpOrder = async (orderIdInput) => {
  const orderId = parseOrderId(orderIdInput);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const order = await cashierModel.findOrderByIdForUpdate(
      connection,
      orderId,
    );

    if (!order) {
      throw new ValidationError(404, "Order does not exist!");
    }

    const lockedMessage =
      "Follow-up orders can only be added while the order is QUEUED. This order is already being prepared or is closed!";

    if (order.status !== "QUEUED") {
      throw new ValidationError(409, lockedMessage);
    }

    const queueEntry = await cashierModel.findQueueEntryByOrderNum(
      connection,
      order.order_seq,
      order.order_id,
    );

    if (queueEntry && String(queueEntry.status).toLowerCase() !== "pending") {
      throw new ValidationError(409, lockedMessage);
    }

    // Locks the cart rows, so a double click cannot add the items twice.
    const cartRows = await cashierModel.findCartItemsForUpdate(connection);
    const cart = groupCartRows(cartRows);

    if (cart.items.length === 0) {
      throw new ValidationError(400, "Your cart is empty!");
    }

    for (const item of cart.items) {
      const merged = await cashierModel.addToOrderItem(
        connection,
        orderId,
        item,
      );
      if (merged === 0) {
        await cashierModel.insertOrderItems(connection, orderId, [item]);
      }
    }

    const items = await cashierModel.findOrderItems(connection, orderId);
    const subtotal = toMoney(
      items.reduce(
        (sum, item) => sum + Math.round(Number(item.line_total) * 100),
        0,
      ) / 100,
    );

    await cashierModel.updateOrderTotals(
      connection,
      orderId,
      subtotal,
      subtotal,
    );

    if (queueEntry) {
      const orderList = items
        .map((item) => `${item.quantity}x ${item.product}`)
        .join(", ");
      await cashierModel.updateQueueOrderList(
        connection,
        queueEntry.orderId,
        orderList,
      );
    }

    await cashierModel.insertTransactionLog(connection, {
      order_id: orderId,
      order_number: order.order_number,
      event: "ORDER_FOLLOW_UP",
      details: JSON.stringify({
        addedItemCount: cart.itemCount,
        addedSubtotal: cart.subtotal,
        newTotal: subtotal,
        added: cart.items.map((item) => ({
          product_id: item.product_id,
          quantity: item.quantity,
        })),
      }),
    });

    await cashierModel.clearCart(connection);
    await connection.commit();

    return {
      order: mapOrder(
        { ...order, subtotal, total: subtotal },
        items,
        queueEntry,
      ),
      added: { itemCount: cart.itemCount, subtotal: cart.subtotal },
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};
