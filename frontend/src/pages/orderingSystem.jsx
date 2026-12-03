import { useCallback, useEffect, useRef, useState } from "react";
import "../cashierStyle.css";
import { apiFetch } from "../auth/api.js";

async function request(path, options = {}) {
  const response = await apiFetch(path, {
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    ...options,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (body && body.message) message = body.message;
    } catch {
      // Keep the status message if the error body is not JSON.
    }
    throw new Error(message);
  }

  return response.json();
}

function fetchMenu(search = "") {
  const query = search ? `?search=${encodeURIComponent(search)}` : "";
  return request(`/cashier/all${query}`);
}

// Falls back to an empty list so the menu still works if categories fail.
function fetchCategories() {
  return request("/cashier/categories").catch(() => []);
}

// Groups products under their category. Categories keep the order the admin
// created them in; a new category is simply the last section.
function groupMenu(items, categories, searching) {
  const sections = categories.map((category) => ({
    name: category.name,
    items: items.filter((item) => item.category === category.name),
  }));

  const known = new Set(categories.map((category) => category.name));
  items.forEach((item) => {
    const name = item.category || "Other";
    if (known.has(item.category)) return;
    let section = sections.find((entry) => entry.name === name);
    if (!section) {
      section = { name, items: [] };
      sections.push(section);
    }
    section.items.push(item);
  });

  // While searching, only show sections that have a match.
  return searching ? sections.filter((entry) => entry.items.length) : sections;
}

function fetchCart() {
  return request("/cashier/cart");
}

function postCartItem(id, quantity = 1) {
  return request("/cashier/cart", {
    method: "POST",
    body: JSON.stringify({ id, quantity }),
  });
}

function putCartItem(id, quantity) {
  return request("/cashier/cart", {
    method: "PUT",
    body: JSON.stringify({ id, quantity }),
  });
}

function deleteCartItem(id) {
  return request(`/cashier/cart/${id}`, { method: "DELETE" });
}

function postCheckout(payload) {
  return request("/cashier/checkout", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function createIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `checkout-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function fetchOrders(status = "QUEUED") {
  return request(`/cashier/orders?status=${encodeURIComponent(status)}`);
}

function putVoidOrder(id, reason) {
  return request(`/cashier/orders/${id}/void`, {
    method: "PUT",
    body: JSON.stringify({ reason }),
  });
}

function postFollowUp(id) {
  return request(`/cashier/orders/${id}/follow-up`, { method: "POST" });
}

// ---------- Helpers ----------
function imageUrl(image) {
  if (!image) return "/food.jpg";
  if (/^https?:\/\//.test(image) || image.charAt(0) === "/") return image;
  return `/${image}`;
}

function peso(amount) {
  return `₱${Number(amount || 0).toFixed(2)}`;
}

const EMPTY_CART = { items: [], itemCount: 0, subtotal: 0, total: 0 };

function toMenuItems(data) {
  const rows = Array.isArray(data) ? data : data.menu || data.items || [];
  return rows.map((item) => ({
    product_id: item.product_id,
    product: item.product,
    category: item.category,
    price: item.price,
    image: item.image,
  }));
}

// Accepts both cart formats: the new { items, itemCount, subtotal, total }
// object and the old plain array, so the page works with either backend.
function toCart(data) {
  const rows = Array.isArray(data) ? data : data.items || data.cart || [];

  const items = rows
    .map((item) => {
      const price = Number(item.price);
      const quantity = Number(item.quantity);
      return {
        ...item,
        price,
        quantity,
        line_total:
          item.line_total !== undefined
            ? Number(item.line_total)
            : price * quantity,
      };
    })
    .filter((item) => item.quantity > 0);

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal =
    items.reduce((sum, item) => sum + Math.round(item.line_total * 100), 0) /
    100;

  const fromBackend = !Array.isArray(data);
  return {
    items,
    itemCount:
      fromBackend && data.itemCount != null ? data.itemCount : itemCount,
    subtotal: fromBackend && data.subtotal != null ? data.subtotal : subtotal,
    total: fromBackend && data.total != null ? data.total : subtotal,
  };
}

function OrderingSystem() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [cart, setCart] = useState(EMPTY_CART);
  const [cartLoading, setCartLoading] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState("");
  const [cartError, setCartError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [orderMethod, setOrderMethod] = useState("dine in");
  const [tableNumber, setTableNumber] = useState("");
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [checkoutSuccess, setCheckoutSuccess] = useState("");
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [orders, setOrders] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [historyFilter, setHistoryFilter] = useState("QUEUED");
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState("");
  const [voidBusy, setVoidBusy] = useState(false);
  const [voidError, setVoidError] = useState("");
  const [voidSuccess, setVoidSuccess] = useState("");
  const [followUpTarget, setFollowUpTarget] = useState(null);
  const [followUpBusy, setFollowUpBusy] = useState(false);
  const [followUpError, setFollowUpError] = useState("");
  const [followUpSuccess, setFollowUpSuccess] = useState("");
  const menuRequest = useRef(0);
  const checkoutKey = useRef(null);

  // Load the menu, optionally filtered. Late responses from older
  // searches are ignored so results never show out of order.
  const loadMenu = useCallback(async (search = "") => {
    const requestId = ++menuRequest.current;
    setLoading(true);
    setError("");
    try {
      const [data, categoryRows] = await Promise.all([
        fetchMenu(search),
        fetchCategories(),
      ]);
      if (requestId !== menuRequest.current) return;
      setItems(toMenuItems(data));
      setCategories(Array.isArray(categoryRows) ? categoryRows : []);
      setAppliedSearch(search);
    } catch (err) {
      if (requestId === menuRequest.current)
        setError(err.message || "Could not load the menu.");
    } finally {
      if (requestId === menuRequest.current) setLoading(false);
    }
  }, []);

  const loadCart = useCallback(async () => {
    setCartLoading(true);
    setCartError("");
    try {
      const data = await fetchCart();
      setCart(toCart(data));
    } catch (err) {
      setCartError(err.message || "Could not load the cart.");
    } finally {
      setCartLoading(false);
    }
  }, []);

  // First load. State is only set inside the promise callbacks (never
  // synchronously in the effect body), which keeps React's lint rule happy.
  useEffect(() => {
    let active = true;

    Promise.all([fetchMenu(), fetchCategories()])
      .then(([data, categoryRows]) => {
        // ignore this result if the person already searched
        if (active && menuRequest.current === 0) {
          setItems(toMenuItems(data));
          setCategories(Array.isArray(categoryRows) ? categoryRows : []);
        }
      })
      .catch((err) => {
        if (active && menuRequest.current === 0)
          setError(err.message || "Could not load the menu.");
      })
      .finally(() => {
        if (active && menuRequest.current === 0) setLoading(false);
      });

    fetchCart()
      .then((data) => {
        if (active) setCart(toCart(data));
      })
      .catch((err) => {
        if (active) setCartError(err.message || "Could not load the cart.");
      });

    return () => {
      active = false;
    };
  }, []);

  // Runs a cart request, then refreshes the cart from the backend
  async function runCartAction(action, failMessage) {
    if (isBusy || checkoutBusy) return;
    setIsBusy(true);
    setCartError("");
    setCheckoutError("");
    setCheckoutSuccess("");
    try {
      await action();
      await loadCart();
    } catch (err) {
      setCartError(err.message || failMessage);
    } finally {
      setIsBusy(false);
    }
  }

  const handleAddToCart = (id) =>
    runCartAction(() => postCartItem(id, 1), "Could not add item to cart.");

  const handleChangeQuantity = (id, quantity) =>
    runCartAction(
      () => putCartItem(id, Math.max(0, quantity)),
      "Could not update the cart.",
    );

  const handleRemove = (id) =>
    runCartAction(() => deleteCartItem(id), "Could not remove the item.");

  async function handleCheckout() {
    if (cart.items.length === 0 || checkoutBusy || isBusy) return;

    const tableNum = Number(tableNumber);

    if (
      orderMethod === "dine in" &&
      (!Number.isInteger(tableNum) || tableNum <= 0)
    ) {
      setCheckoutError(
        "Enter a valid table number before verifying the order.",
      );
      setCheckoutSuccess("");
      return;
    }

    if (!checkoutKey.current) checkoutKey.current = createIdempotencyKey();

    setCheckoutBusy(true);
    setCheckoutError("");
    setCheckoutSuccess("");

    try {
      const result = await postCheckout({
        tableNum: orderMethod === "dine in" ? tableNum : 0,
        method: orderMethod,
        idempotencyKey: checkoutKey.current,
      });

      checkoutKey.current = null;
      setTableNumber("");
      setCart(EMPTY_CART);
      setCheckoutSuccess(
        `Order ${result.order.order_number} sent to the kitchen · ${peso(
          result.order.total,
        )}`,
      );
      await loadCart();
    } catch (err) {
      setCheckoutError(err.message || "Could not verify the order.");
    } finally {
      setCheckoutBusy(false);
    }
  }

  // ---------- Order history and voiding ----------
  const loadOrders = useCallback(async (filter) => {
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const data = await fetchOrders(filter);
      setOrders(Array.isArray(data) ? data : data.orders || []);
    } catch (err) {
      setHistoryError(err.message || "Could not load order history.");
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  // While the history is open, quietly refresh it so an order disappears from
  // the "Active" list as soon as the kitchen starts preparing it.
  useEffect(() => {
    if (!isHistoryOpen) return undefined;
    let active = true;

    const timer = setInterval(async () => {
      if (voidBusy || followUpBusy) return;
      try {
        const data = await fetchOrders(historyFilter);
        if (active) setOrders(Array.isArray(data) ? data : data.orders || []);
      } catch {
        // keep showing the current list if a refresh fails
      }
    }, 5000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isHistoryOpen, historyFilter, voidBusy, followUpBusy]);

  function resetVoid() {
    setVoidTarget(null);
    setVoidReason("");
    setVoidError("");
  }

  function resetFollowUp() {
    setFollowUpTarget(null);
    setFollowUpError("");
  }

  function toggleHistory() {
    if (isHistoryOpen) {
      setIsHistoryOpen(false);
      return;
    }
    setIsOpen(false);
    setIsHistoryOpen(true);
    resetVoid();
    resetFollowUp();
    setVoidSuccess("");
    setFollowUpSuccess("");
    loadOrders(historyFilter);
  }

  function handleFilterChange(event) {
    const filter = event.target.value;
    setHistoryFilter(filter);
    resetVoid();
    resetFollowUp();
    setVoidSuccess("");
    setFollowUpSuccess("");
    loadOrders(filter);
  }

  async function handleVoid(orderId) {
    const reason = voidReason.trim();

    if (!reason) {
      setVoidError("Enter a reason before voiding the order.");
      return;
    }
    if (voidBusy) return;

    setVoidBusy(true);
    setVoidError("");
    setVoidSuccess("");

    try {
      const result = await putVoidOrder(orderId, reason);
      const voided = result.order;

      // Update the list right away without waiting for a reload
      setOrders((prev) =>
        historyFilter === "QUEUED"
          ? prev.filter((order) => order.order_id !== orderId)
          : prev.map((order) =>
              order.order_id === orderId
                ? { ...order, status: voided.status, stage: voided.status }
                : order,
            ),
      );
      resetVoid();
      setVoidSuccess(`Order ${voided.order_number} was voided.`);
    } catch (err) {
      setVoidError(err.message || "Could not void the order.");
    } finally {
      setVoidBusy(false);
    }
  }

  // Adds whatever is in the cart to an order that is still queued
  async function handleFollowUp(orderId) {
    if (followUpBusy || isBusy || cart.items.length === 0) return;

    setFollowUpBusy(true);
    setFollowUpError("");
    setFollowUpSuccess("");

    try {
      const result = await postFollowUp(orderId);
      const updated = result.order;

      // Show the merged items and new total right away
      setOrders((prev) =>
        prev.map((order) =>
          order.order_id === orderId ? { ...order, ...updated } : order,
        ),
      );
      setCart(EMPTY_CART);
      setFollowUpTarget(null);
      setFollowUpSuccess(
        `Added to order ${updated.order_number}. New total ${peso(updated.total)}.`,
      );
      await loadCart();
    } catch (err) {
      setFollowUpError(err.message || "Could not add the follow-up order.");
      loadOrders(historyFilter); // the order may have just moved to the kitchen
    } finally {
      setFollowUpBusy(false);
    }
  }

  function handleSearch(event) {
    event.preventDefault();
    loadMenu(searchTerm.trim());
  }

  function handleSearchChange(event) {
    const value = event.target.value;
    setSearchTerm(value);
    // Clearing the box (including the browser's × button) shows every meal again
    if (value === "" && appliedSearch !== "") loadMenu("");
  }

  const menuSections = groupMenu(items, categories, Boolean(appliedSearch));

  const quantities = Object.fromEntries(
    cart.items.map((item) => [item.product_id, Number(item.quantity)]),
  );

  return (
    <>
      <header>
        <p>Sinalab Garden</p>
        <h1>Order Management</h1>
      </header>

      <nav>
        <form className="nav-search" role="search" onSubmit={handleSearch}>
          <input
            type="search"
            placeholder="Search meals..."
            aria-label="Search menu"
            value={searchTerm}
            onChange={handleSearchChange}
          />
          <button type="submit">Find</button>
        </form>
        <div className="nav-actions">
          <button
            type="button"
            className="cart-trigger history-trigger"
            aria-label="Open order history"
            onClick={toggleHistory}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="size-6"
            >
              <path
                fillRule="evenodd"
                d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25ZM12.75 6a.75.75 0 0 0-1.5 0v6c0 .414.336.75.75.75h4.5a.75.75 0 0 0 0-1.5h-3.75V6Z"
                clipRule="evenodd"
              />
            </svg>
          </button>
          <button
            type="button"
            className="cart-trigger"
            aria-label={`Open cart, ${cart.itemCount} items`}
            onClick={() => {
              setIsHistoryOpen(false);
              setIsOpen(!isOpen);
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="size-6"
            >
              <path d="M2.25 2.25a.75.75 0 0 0 0 1.5h1.386c.17 0 .318.114.362.278l2.558 9.592a3.752 3.752 0 0 0-2.806 3.63c0 .414.336.75.75.75h15.75a.75.75 0 0 0 0-1.5H5.378A2.25 2.25 0 0 1 7.5 15h11.218a.75.75 0 0 0 .674-.421 60.358 60.358 0 0 0 2.96-7.228.75.75 0 0 0-.525-.965A60.864 60.864 0 0 0 5.68 4.509l-.232-.867A1.875 1.875 0 0 0 3.636 2.25H2.25ZM3.75 20.25a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0ZM16.5 20.25a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0Z" />
            </svg>
            {cart.itemCount > 0 && (
              <span className="cart-badge">{cart.itemCount}</span>
            )}
          </button>
          {isOpen && (
            <div className="cart-overlay open">
              <div className="cart-container">
                <div className="cart-header">
                  <h3>Your Cart</h3>
                  <button
                    id="closeCartBtn"
                    className="close-btn"
                    aria-label="Close cart"
                    onClick={() => setIsOpen(false)}
                  >
                    &times;
                  </button>
                </div>

                <div className="cart-items">
                  {cartError && (
                    <p className="cart-status cart-status--error">
                      {cartError}
                    </p>
                  )}
                  {cartLoading && cart.items.length === 0 && (
                    <p className="cart-status">Loading cart...</p>
                  )}
                  {!cartLoading && cart.items.length === 0 && (
                    <p className="cart-status">Your cart is empty.</p>
                  )}
                  {cart.items.map((item) => (
                    <div className="cart-row" key={item.product_id}>
                      <div className="cart-row-info">
                        <p className="cart-row-name">{item.product}</p>
                        <p className="cart-row-price">
                          {peso(item.price)} each &middot;{" "}
                          {peso(item.line_total)}
                        </p>
                        <button
                          type="button"
                          className="remove-btn"
                          disabled={isBusy || checkoutBusy}
                          onClick={() => handleRemove(item.product_id)}
                        >
                          Remove
                        </button>
                      </div>
                      <div className="qty-controls">
                        <button
                          type="button"
                          aria-label={`Remove one ${item.product}`}
                          disabled={isBusy || checkoutBusy}
                          onClick={() =>
                            handleChangeQuantity(
                              item.product_id,
                              item.quantity - 1,
                            )
                          }
                        >
                          &minus;
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Add one ${item.product}`}
                          disabled={isBusy || checkoutBusy}
                          onClick={() =>
                            handleChangeQuantity(
                              item.product_id,
                              item.quantity + 1,
                            )
                          }
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="checkout-ctn">
                  <p className="cart-summary-row">
                    <span>
                      Subtotal ({cart.itemCount}{" "}
                      {cart.itemCount === 1 ? "item" : "items"})
                    </span>
                    <span>{peso(cart.subtotal)}</span>
                  </p>
                  <p className="cart-total">
                    <span>Total</span>
                    <span>{peso(cart.total)}</span>
                  </p>

                  <div className="checkout-fields">
                    <label className="checkout-field">
                      <span>Order type</span>
                      <select
                        value={orderMethod}
                        disabled={checkoutBusy}
                        onChange={(event) => {
                          setOrderMethod(event.target.value);
                          setCheckoutError("");
                        }}
                      >
                        <option value="dine in">Dine in</option>
                        <option value="take out">Take out</option>
                      </select>
                    </label>

                    {orderMethod === "dine in" && (
                      <label className="checkout-field">
                        <span>Table number</span>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          inputMode="numeric"
                          placeholder="e.g. 4"
                          value={tableNumber}
                          disabled={checkoutBusy}
                          onChange={(event) => {
                            setTableNumber(event.target.value);
                            setCheckoutError("");
                          }}
                        />
                      </label>
                    )}
                  </div>

                  {checkoutError && (
                    <p
                      className="checkout-status checkout-status--error"
                      role="alert"
                    >
                      {checkoutError}
                    </p>
                  )}
                  {checkoutSuccess && (
                    <p
                      className="checkout-status checkout-status--success"
                      role="status"
                    >
                      {checkoutSuccess}
                    </p>
                  )}

                  <button
                    className="checkout-btn"
                    disabled={
                      cart.items.length === 0 ||
                      isBusy ||
                      checkoutBusy ||
                      (orderMethod === "dine in" && !(Number(tableNumber) > 0))
                    }
                    onClick={handleCheckout}
                  >
                    {checkoutBusy ? "Sending order..." : "Verify Order"}
                  </button>
                </div>
              </div>
            </div>
          )}
          {isHistoryOpen && (
            <div className="cart-overlay open">
              <div className="cart-container history-container">
                <div className="cart-header">
                  <h3>Order History</h3>
                  <button
                    className="close-btn"
                    aria-label="Close order history"
                    onClick={() => setIsHistoryOpen(false)}
                  >
                    &times;
                  </button>
                </div>

                <div className="history-filter">
                  <label className="checkout-field">
                    <span>Show</span>
                    <select
                      value={historyFilter}
                      disabled={historyLoading || voidBusy}
                      onChange={handleFilterChange}
                    >
                      <option value="QUEUED">Active (queued)</option>
                      <option value="ALL">All orders</option>
                    </select>
                  </label>
                </div>

                <p className="history-hint">
                  {cart.items.length > 0
                    ? `Cart has ${cart.itemCount} ${
                        cart.itemCount === 1 ? "item" : "items"
                      } (${peso(cart.total)}) ready to add as a follow-up order.`
                    : "To add a follow-up order, put the items in the cart first, then choose a queued order below."}
                </p>

                <div className="cart-items">
                  {historyError && (
                    <p className="cart-status cart-status--error">
                      {historyError}
                    </p>
                  )}
                  {historyLoading && orders.length === 0 && (
                    <p className="cart-status">Loading orders...</p>
                  )}
                  {!historyLoading && !historyError && orders.length === 0 && (
                    <p className="cart-status">No orders to show.</p>
                  )}

                  {orders.map((order) => (
                    <div className="history-order" key={order.order_id}>
                      <div className="history-order-head">
                        <p className="cart-row-name">#{order.order_number}</p>
                        <span
                          className={`history-badge history-badge--${String(
                            order.stage || order.status,
                          )
                            .toLowerCase()
                            .replace(/\s+/g, "-")}`}
                        >
                          {order.stage || order.status}
                        </span>
                      </div>
                      <p className="cart-row-price">
                        {order.items
                          .map((item) => `${item.quantity}x ${item.product}`)
                          .join(", ")}
                      </p>
                      <p className="cart-row-price">
                        Total {peso(order.total)}
                      </p>

                      {(order.stage || order.status) === "QUEUED" &&
                        voidTarget !== order.order_id &&
                        followUpTarget !== order.order_id && (
                          <div className="history-order-actions">
                            <button
                              type="button"
                              className="followup-btn"
                              disabled={voidBusy || followUpBusy}
                              onClick={() => {
                                resetVoid();
                                setFollowUpTarget(order.order_id);
                                setFollowUpError("");
                                setVoidSuccess("");
                                setFollowUpSuccess("");
                              }}
                            >
                              Add follow-up
                            </button>
                            <button
                              type="button"
                              className="void-btn"
                              disabled={voidBusy || followUpBusy}
                              onClick={() => {
                                resetFollowUp();
                                setVoidTarget(order.order_id);
                                setVoidReason("");
                                setVoidError("");
                                setVoidSuccess("");
                                setFollowUpSuccess("");
                              }}
                            >
                              Void order
                            </button>
                          </div>
                        )}

                      {followUpTarget === order.order_id && (
                        <div className="followup-form">
                          {cart.items.length === 0 ? (
                            <p className="checkout-status checkout-status--error">
                              Your cart is empty. Close this window, add the
                              follow-up items to the cart, then come back.
                            </p>
                          ) : (
                            <p className="cart-row-price">
                              Add {cart.itemCount}{" "}
                              {cart.itemCount === 1 ? "item" : "items"} (
                              {peso(cart.total)}) from the cart to this order?
                            </p>
                          )}
                          {followUpError && (
                            <p
                              className="checkout-status checkout-status--error"
                              role="alert"
                            >
                              {followUpError}
                            </p>
                          )}
                          <div className="void-actions">
                            <button
                              type="button"
                              className="followup-confirm-btn"
                              disabled={followUpBusy || cart.items.length === 0}
                              onClick={() => handleFollowUp(order.order_id)}
                            >
                              {followUpBusy ? "Adding..." : "Confirm follow-up"}
                            </button>
                            <button
                              type="button"
                              className="void-cancel-btn"
                              disabled={followUpBusy}
                              onClick={resetFollowUp}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {voidTarget === order.order_id && (
                        <div className="void-form">
                          <input
                            type="text"
                            placeholder="Reason for voiding"
                            aria-label="Reason for voiding"
                            maxLength={255}
                            value={voidReason}
                            disabled={voidBusy}
                            onChange={(event) => {
                              setVoidReason(event.target.value);
                              setVoidError("");
                            }}
                          />
                          {voidError && (
                            <p
                              className="checkout-status checkout-status--error"
                              role="alert"
                            >
                              {voidError}
                            </p>
                          )}
                          <div className="void-actions">
                            <button
                              type="button"
                              className="void-confirm-btn"
                              disabled={voidBusy || !voidReason.trim()}
                              onClick={() => handleVoid(order.order_id)}
                            >
                              {voidBusy ? "Voiding..." : "Confirm void"}
                            </button>
                            <button
                              type="button"
                              className="void-cancel-btn"
                              disabled={voidBusy}
                              onClick={resetVoid}
                            >
                              Keep order
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {(voidSuccess || followUpSuccess) && (
                  <div className="history-footer">
                    <p
                      className="checkout-status checkout-status--success"
                      role="status"
                    >
                      {voidSuccess || followUpSuccess}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </nav>

      <section id="category">
        {loading && <p className="menu-status">Loading menu...</p>}
        {error && <p className="menu-status menu-status--error">{error}</p>}
        {cartError && !isOpen && (
          <p className="menu-status menu-status--error">{cartError}</p>
        )}
        {checkoutSuccess && !isOpen && (
          <p className="menu-status menu-status--success">{checkoutSuccess}</p>
        )}
        {!loading && !error && items.length === 0 && appliedSearch && (
          <p className="menu-status">
            {`No meals match "${appliedSearch}". Try a different word.`}
          </p>
        )}
        {!loading && !error && menuSections.length === 0 && !appliedSearch && (
          <p className="menu-status">No menu items available.</p>
        )}
        {!loading &&
          !error &&
          menuSections.map((section) => (
            <section className="menu-category" key={section.name}>
              <h2>{section.name}</h2>
              <div className="menu-items">
                {section.items.length === 0 && (
                  <p className="menu-status">
                    No products in this category yet.
                  </p>
                )}

                {section.items.map((item) => {
                  const quantity = quantities[item.product_id] || 0;
                  return (
                    <article
                      key={item.product_id}
                      className={quantity > 0 ? "card card--added" : "card"}
                    >
                      <a
                        href="#category"
                        className="tappable-card"
                        onClick={(event) => {
                          event.preventDefault();
                          handleAddToCart(item.product_id);
                        }}
                      >
                        <span className="card-body">
                          <img src={imageUrl(item.image)} alt={item.product} />
                          <h3>{item.product}</h3>
                          <p className="card-price">{peso(item.price)}</p>
                          <p className="card-hint">
                            {quantity > 0
                              ? `In cart: ${quantity}`
                              : "Tap to add"}
                          </p>
                        </span>
                      </a>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
      </section>
    </>
  );
}

export default OrderingSystem;
