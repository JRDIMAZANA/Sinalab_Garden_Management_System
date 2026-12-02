import { useCallback, useEffect, useState } from "react";
import { apiFetch, responseError } from "../auth/api.js";

const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});

async function request(path, options, fallback) {
  const response = await apiFetch(path, options);
  if (!response.ok) throw new Error(await responseError(response, fallback));
  return response.json();
}

export default function ProductCategoryManager() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [categoryName, setCategoryName] = useState("");
  const [productName, setProductName] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [price, setPrice] = useState("");
  const [imageurl, setImageurl] = useState("");
  const [busy, setBusy] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [editingProductId, setEditingProductId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [cat, prod] = await Promise.all([
        request("/admin/categories", {}, "Unable to load categories."),
        request("/admin/products", {}, "Unable to load products."),
      ]);
      setCategories(cat.categories || []);
      setProducts(prod.products || []);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  // Wraps every action: clears messages, shows busy state, reloads the lists.
  const run = async (action, successMessage) => {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await action();
      setNotice(successMessage);
      await load();
      return true;
    } catch (actionError) {
      setError(actionError.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const resetCategoryForm = () => {
    setEditingCategoryId(null);
    setCategoryName("");
  };

  const startEditCategory = (category) => {
    setEditingCategoryId(category.category_id);
    setCategoryName(category.name);
  };

  const submitCategory = async (event) => {
    event.preventDefault();
    const editing = editingCategoryId !== null;
    const ok = await run(
      () =>
        request(
          editing
            ? `/admin/categories/${editingCategoryId}`
            : "/admin/categories",
          {
            method: editing ? "PUT" : "POST",
            body: JSON.stringify({ name: categoryName }),
          },
          editing ? "Unable to update category." : "Unable to add category.",
        ),
      `Category "${categoryName.trim()}" ${editing ? "updated" : "added"}.`,
    );
    if (ok) resetCategoryForm();
  };

  const removeCategory = (category) => {
    if (!window.confirm(`Delete category "${category.name}"?`)) return;
    if (editingCategoryId === category.category_id) resetCategoryForm();
    run(
      () =>
        request(
          `/admin/categories/${category.category_id}`,
          { method: "DELETE" },
          "Unable to delete category.",
        ),
      `Category "${category.name}" deleted.`,
    );
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setProductName("");
    setProductCategory("");
    setPrice("");
    setImageurl("");
  };

  const startEditProduct = (product) => {
    setEditingProductId(product.product_id);
    setProductName(product.product);
    setProductCategory(product.category);
    setPrice(String(product.price));
    setImageurl(product.image || "");
  };

  const submitProduct = async (event) => {
    event.preventDefault();
    const editing = editingProductId !== null;
    const ok = await run(
      () =>
        request(
          editing ? `/admin/products/${editingProductId}` : "/admin/products",
          {
            method: editing ? "PUT" : "POST",
            body: JSON.stringify({
              product: productName,
              category: productCategory,
              price,
              imageurl,
            }),
          },
          editing ? "Unable to update product." : "Unable to add product.",
        ),
      `Product "${productName.trim()}" ${editing ? "updated" : "added"}.`,
    );
    if (ok) resetProductForm();
  };

  const removeProduct = (product) => {
    if (!window.confirm(`Delete product "${product.product}"?`)) return;
    if (editingProductId === product.product_id) resetProductForm();
    run(
      () =>
        request(
          `/admin/products/${product.product_id}`,
          { method: "DELETE" },
          "Unable to delete product.",
        ),
      `Product "${product.product}" deleted.`,
    );
  };

  return (
    <>
      <section className="admin-heading">
        <p className="login-eyebrow">Menu management</p>
        <h1>Products &amp; categories</h1>
      </section>

      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="auth-success" role="status">
          {notice}
        </p>
      )}

      <section className="admin-card">
        <h2>Categories</h2>
        <form className="admin-form admin-inline-form" onSubmit={submitCategory}>
          <input
            aria-label="New category name"
            placeholder="e.g. Beverages"
            maxLength={60}
            value={categoryName}
            onChange={(event) => setCategoryName(event.target.value)}
            required
          />
          <button type="submit" disabled={busy}>
            {editingCategoryId !== null ? "Save category" : "Add category"}
          </button>
          {editingCategoryId !== null && (
            <button
              type="button"
              className="admin-refresh"
              onClick={resetCategoryForm}
            >
              Cancel
            </button>
          )}
        </form>

        {loading ? (
          <p className="admin-empty">Loading…</p>
        ) : categories.length === 0 ? (
          <p className="admin-empty">No categories yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Products</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => (
                  <tr key={category.category_id}>
                    <td>{category.name}</td>
                    <td>{category.product_count}</td>
                    <td className="admin-actions">
                      <button
                        type="button"
                        className="admin-refresh"
                        disabled={busy}
                        onClick={() => startEditCategory(category)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="admin-delete"
                        disabled={busy}
                        onClick={() => removeCategory(category)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-card">
        <h2>Products</h2>
        <form className="admin-form" onSubmit={submitProduct}>
          <label htmlFor="product-name">Product name</label>
          <input
            id="product-name"
            maxLength={100}
            value={productName}
            onChange={(event) => setProductName(event.target.value)}
            required
          />
          <label htmlFor="product-category">Category</label>
          <select
            id="product-category"
            value={productCategory}
            onChange={(event) => setProductCategory(event.target.value)}
            required
          >
            <option value="">Select a category…</option>
            {categories.map((category) => (
              <option key={category.category_id} value={category.name}>
                {category.name}
              </option>
            ))}
          </select>
          <label htmlFor="product-price">Price (PHP)</label>
          <input
            id="product-price"
            type="number"
            min="0.01"
            step="0.01"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            required
          />
          <label htmlFor="product-image">Image link (optional)</label>
          <input
            id="product-image"
            placeholder="https://… or /food.jpg"
            value={imageurl}
            onChange={(event) => setImageurl(event.target.value)}
          />
          <button type="submit" disabled={busy || categories.length === 0}>
            {editingProductId !== null ? "Save changes" : "Add product"}
          </button>
          {editingProductId !== null && (
            <button
              type="button"
              className="admin-refresh"
              onClick={resetProductForm}
            >
              Cancel
            </button>
          )}
          {categories.length === 0 && !loading && (
            <p className="admin-empty">Add a category first.</p>
          )}
        </form>

        {loading ? null : products.length === 0 ? (
          <p className="admin-empty">No products yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.product_id}>
                    <td>{product.product}</td>
                    <td>{product.category}</td>
                    <td>{peso.format(product.price)}</td>
                    <td className="admin-actions">
                      <button
                        type="button"
                        className="admin-refresh"
                        disabled={busy}
                        onClick={() => startEditProduct(product)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="admin-delete"
                        disabled={busy}
                        onClick={() => removeProduct(product)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
