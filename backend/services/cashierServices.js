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
