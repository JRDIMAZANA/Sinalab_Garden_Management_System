import * as cashierController from "../controllers/cashierController.js";
import express from "express";

const cashierRoutes = express.Router();

// Menu
cashierRoutes.get("/all", cashierController.fetchAllMenu);
cashierRoutes.get("/categories", cashierController.fetchCategories);

// Cart
cashierRoutes.get("/cart", cashierController.fetchCart);
cashierRoutes.post("/cart", cashierController.addCartItem);
cashierRoutes.put("/cart", cashierController.updateCartItem);
cashierRoutes.delete("/cart/:id", cashierController.deleteCartItem);

// Checkout
cashierRoutes.post("/checkout", cashierController.checkout);

// Order history and voiding
cashierRoutes.get("/orders", cashierController.fetchOrders);
cashierRoutes.put("/orders/:id/void", cashierController.voidOrder);

// Follow-up order (adds the cart to a QUEUED order)
cashierRoutes.post("/orders/:id/follow-up", cashierController.addFollowUpOrder);

export default cashierRoutes;
