import pool from "../config/db.js";
import * as model from "../models/adminProductModel.js";
import ValidationError from "../utils/ValidationError.js";

const MAX_PRICE = 100000;

function parseId(value, label) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError(400, `A valid ${label} id is required!`);
  }
  return id;
}

function cleanName(value, label, maxLength) {
  const name = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!name) throw new ValidationError(400, `${label} is required!`);
  if (name.length > maxLength) {
    throw new ValidationError(
      400,
      `${label} must be ${maxLength} characters or less!`,
    );
  }
  return name;
}

function parsePrice(value) {
  const price = Number(value);
  if (!Number.isFinite(price) || price <= 0 || price > MAX_PRICE) {
    throw new ValidationError(
      400,
      `Price must be greater than 0 and not more than ${MAX_PRICE}!`,
    );
  }
  return Math.round(price * 100) / 100;
}

function parseImageUrl(value) {
  const url = String(value ?? "").trim();
  if (!url) return null;
  if (url.length > 500) {
    throw new ValidationError(400, "Image URL is too long!");
  }
  // Allow absolute http(s) URLs or files in the frontend's /public folder.
  if (!/^https?:\/\//i.test(url) && !url.startsWith("/")) {
    throw new ValidationError(
      400,
      "Image must be an http(s) link or a path starting with '/'!",
    );
  }
  return url;
}

function mapProduct(row) {
  return {
    product_id: Number(row.product_id),
    product: row.product,
    category: row.category,
    price: Number(row.price),
    image: row.imageurl,
  };
}

// ---------- Categories ----------

export const listCategories = async () => {
  const rows = await model.listCategories();
  return rows.map((row) => ({
    category_id: Number(row.category_id),
    name: row.name,
    product_count: Number(row.product_count),
  }));
};

export const addCategory = async (payload = {}) => {
  const name = cleanName(payload.name, "Category name", 60);

  if (await model.findCategoryByName(name)) {
    throw new ValidationError(409, "Category already exists!");
  }

  try {
    const categoryId = await model.insertCategory(name);
    return { category_id: Number(categoryId), name, product_count: 0 };
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw new ValidationError(409, "Category already exists!");
    }
    throw error;
  }
};

export const removeCategory = async (id) => {
  const categoryId = parseId(id, "category");
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const category = await model.findCategoryByIdForUpdate(
      connection,
      categoryId,
    );
    if (!category) throw new ValidationError(404, "Category does not exist!");

    const inUse = await model.countProductsInCategory(connection, category.name);
    if (inUse > 0) {
      throw new ValidationError(
        409,
        `Cannot delete "${category.name}": ${inUse} product(s) still use it. Remove or move those products first.`,
      );
    }

    await model.deleteCategory(connection, categoryId);
    await connection.commit();
    return { category_id: categoryId, name: category.name };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

// ---------- Products ----------

export const listProducts = async () => {
  const rows = await model.listProducts();
  return rows.map(mapProduct);
};

export const addProduct = async (payload = {}) => {
  const product = cleanName(payload.product, "Product name", 100);
  const price = parsePrice(payload.price);
  const imageurl = parseImageUrl(payload.imageurl);
  const categoryName = cleanName(payload.category, "Category", 60);

  // Category must be one the admin created (keeps the menu consistent).
  const category = await model.findCategoryByName(categoryName);
  if (!category) {
    throw new ValidationError(404, "Category does not exist! Add it first.");
  }

  if (await model.findProductByName(product)) {
    throw new ValidationError(409, "A product with that name already exists!");
  }

  const productId = await model.insertProduct({
    product,
    category: category.name,
    price,
    imageurl,
  });

  return mapProduct({
    product_id: productId,
    product,
    category: category.name,
    price,
    imageurl,
  });
};

export const removeProduct = async (id) => {
  const productId = parseId(id, "product");
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const product = await model.findProductByIdForUpdate(connection, productId);
    if (!product) throw new ValidationError(404, "Product does not exist!");

    await model.deleteCartItemsByProduct(connection, productId);
    await model.deleteProduct(connection, productId);
    await connection.commit();
    return { product_id: productId, product: product.product };
  } catch (error) {
    await connection.rollback();
    // The product appears in past orders and the database protects that history.
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      throw new ValidationError(
        409,
        "This product is part of existing orders and cannot be deleted.",
      );
    }
    throw error;
  } finally {
    connection.release();
  }
};

// ---------- Edit ----------

export const updateCategory = async (id, payload = {}) => {
  const categoryId = parseId(id, "category");
  const name = cleanName(payload.name, "Category name", 60);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const category = await model.findCategoryByIdForUpdate(
      connection,
      categoryId,
    );
    if (!category) throw new ValidationError(404, "Category does not exist!");

    if (await model.findCategoryByNameExcluding(name, categoryId)) {
      throw new ValidationError(409, "Category already exists!");
    }

    if (name !== category.name) {
      await model.renameCategory(connection, categoryId, name);
      await model.moveProductsToCategory(connection, category.name, name);
    }

    await connection.commit();
    return { category_id: categoryId, name };
  } catch (error) {
    await connection.rollback();
    if (error.code === "ER_DUP_ENTRY") {
      throw new ValidationError(409, "Category already exists!");
    }
    throw error;
  } finally {
    connection.release();
  }
};

export const updateProduct = async (id, payload = {}) => {
  const productId = parseId(id, "product");
  const product = cleanName(payload.product, "Product name", 100);
  const price = parsePrice(payload.price);
  const imageurl = parseImageUrl(payload.imageurl);
  const categoryName = cleanName(payload.category, "Category", 60);

  const category = await model.findCategoryByName(categoryName);
  if (!category) {
    throw new ValidationError(404, "Category does not exist! Add it first.");
  }

  if (await model.findProductByNameExcluding(product, productId)) {
    throw new ValidationError(409, "A product with that name already exists!");
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const existing = await model.findProductByIdForUpdate(connection, productId);
    if (!existing) throw new ValidationError(404, "Product does not exist!");

    await model.updateProduct(connection, productId, {
      product,
      category: category.name,
      price,
      imageurl,
    });

    await connection.commit();
    return mapProduct({
      product_id: productId,
      product,
      category: category.name,
      price,
      imageurl,
    });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};
