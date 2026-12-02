import * as service from "../services/adminProductService.js";

function sendError(res, error, fallbackMessage) {
  const statusCode = error.statusCode || 500;
  if (statusCode >= 500) console.error(error);
  res
    .status(statusCode)
    .json({ error: statusCode >= 500 ? fallbackMessage : error.message });
}

// Categories
export const listCategories = async (_req, res) => {
  try {
    res.status(200).json({ success: true, categories: await service.listCategories() });
  } catch (error) {
    sendError(res, error, "Failed to load categories.");
  }
};

export const addCategory = async (req, res) => {
  try {
    const category = await service.addCategory(req.body || {});
    res.status(201).json({ success: true, message: "Category added!", category });
  } catch (error) {
    sendError(res, error, "Failed to add category.");
  }
};

export const removeCategory = async (req, res) => {
  try {
    const category = await service.removeCategory(req.params.id);
    res.status(200).json({ success: true, message: "Category removed!", category });
  } catch (error) {
    sendError(res, error, "Failed to remove category.");
  }
};

// Products
export const listProducts = async (_req, res) => {
  try {
    res.status(200).json({ success: true, products: await service.listProducts() });
  } catch (error) {
    sendError(res, error, "Failed to load products.");
  }
};

export const addProduct = async (req, res) => {
  try {
    const product = await service.addProduct(req.body || {});
    res.status(201).json({ success: true, message: "Product added!", product });
  } catch (error) {
    sendError(res, error, "Failed to add product.");
  }
};

export const removeProduct = async (req, res) => {
  try {
    const product = await service.removeProduct(req.params.id);
    res.status(200).json({ success: true, message: "Product removed!", product });
  } catch (error) {
    sendError(res, error, "Failed to remove product.");
  }
};

export const updateCategory = async (req, res) => {
  try {
    const category = await service.updateCategory(req.params.id, req.body || {});
    res.status(200).json({ success: true, message: "Category updated!", category });
  } catch (error) {
    sendError(res, error, "Failed to update category.");
  }
};

export const updateProduct = async (req, res) => {
  try {
    const product = await service.updateProduct(req.params.id, req.body || {});
    res.status(200).json({ success: true, message: "Product updated!", product });
  } catch (error) {
    sendError(res, error, "Failed to update product.");
  }
};
