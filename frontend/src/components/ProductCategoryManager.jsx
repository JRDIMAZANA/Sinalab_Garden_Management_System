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

  const addCategory = async (event) => {
    event.preventDefault();
    const ok = await run(
      () =>
        request(
          "/admin/categories",
          { method: "POST", body: JSON.stringify({ name: categoryName }) },
          "Unable to add category.",
        ),
      `Category "${categoryName.trim()}" added.`,
    );
    if (ok) setCategoryName("");
  };

  const removeCategory = (category) => {
    if (!window.confirm(`Delete category "${category.name}"?`)) return;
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

  const addProduct = async (event) => {
    event.preventDefault();
    const ok = await run(
      () =>
        request(
          "/admin/products",
          {
            method: "POST",
            body: JSON.stringify({
              product: productName,
              category: productCategory,
              price,
              imageurl,
            }),
          },
          "Unable to add product.",
        ),
      `Product "${productName.trim()}" added.`,
    );
    if (ok) {
      setProductName("");
      setPrice("");
      setImageurl("");
    }
  };

  const removeProduct = (product) => {
    if (!window.confirm(`Delete product "${product.product}"?`)) return;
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
        <form className="admin-form admin-inline-form" onSubmit={addCategory}>
          <input
            aria-label="New category name"
            placeholder="e.g. Beverages"
            maxLength={60}
            value={categoryName}
            onChange={(event) => setCategoryName(event.target.value)}
            required
          />
          <button type="submit" disabled={busy}>
            Add category
          </button>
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
                    <td>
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
        <form className="admin-form" onSubmit={addProduct}>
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
            Add product
          </button>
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
                    <td>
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
