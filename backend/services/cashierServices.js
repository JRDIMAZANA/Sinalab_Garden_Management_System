import * as cashierModel from "../models/cashierModel.js";
import ValidationError from "../utils/ValidationError.js";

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
