import * as cashierServices from "../services/cashierServices.js";

function sendError(res, error, fallbackMessage) {
  const statusCode = error.statusCode || 500;

  if (statusCode >= 500) {
    console.error(error);
  }

  res.status(statusCode).json({
    message: error.message || fallbackMessage,
  });
}

export const fetchAllMenu = async (req, res) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const menu = await cashierServices.fetchAllMenu(search);
    res.status(200).json(menu);
  } catch (error) {
    sendError(res, error, "Failed to fetch menu");
  }
};

export const fetchCategories = async (req, res) => {
  try {
    res.status(200).json(await cashierServices.fetchCategories());
  } catch (error) {
    sendError(res, error, "Failed to fetch categories");
  }
};

export const fetchCart = async (req, res) => {
  try {
    const cart = await cashierServices.fetchCart();
    res.status(200).json(cart);
  } catch (error) {
    sendError(res, error, "Failed to fetch cart");
  }
};

export const addCartItem = async (req, res) => {
  try {
    const cart = await cashierServices.addToCart(req.body);
    res.status(200).json(cart);
  } catch (error) {
    sendError(res, error, "Failed to add item to cart");
  }
};

export const updateCartItem = async (req, res) => {
  try {
    const cart = await cashierServices.updateCartItem(req.body);
    res.status(200).json(cart);
  } catch (error) {
    sendError(res, error, "Failed to update cart");
  }
};

export const deleteCartItem = async (req, res) => {
  try {
    const cart = await cashierServices.removeCartItem(req.params.id);
    res.status(200).json(cart);
  } catch (error) {
    sendError(res, error, "Failed to remove item from cart");
  }
};

export const checkout = async (req, res) => {
  try {
    const result = await cashierServices.checkout(req.body);
    res.status(201).json(result);
  } catch (error) {
    sendError(res, error, "Failed to place order");
  }
};

export const fetchOrders = async (req, res) => {
  try {
    const orders = await cashierServices.fetchOrderHistory({
      status: typeof req.query.status === "string" ? req.query.status : "",
      limit: req.query.limit,
    });
    res.status(200).json(orders);
  } catch (error) {
    sendError(res, error, "Failed to fetch order history");
  }
};

export const voidOrder = async (req, res) => {
  try {
    const result = await cashierServices.voidOrder(req.params.id, req.body);
    res.status(200).json(result);
  } catch (error) {
    sendError(res, error, "Failed to void order");
  }
};

export const addFollowUpOrder = async (req, res) => {
  try {
    const result = await cashierServices.addFollowUpOrder(req.params.id);
    res.status(200).json(result);
  } catch (error) {
    sendError(res, error, "Failed to add follow-up order");
  }
};
