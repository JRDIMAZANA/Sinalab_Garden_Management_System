import express from "express";
import * as controller from "../controllers/adminProductController.js";

const adminProductRoutes = express.Router();

// Categories
adminProductRoutes.get("/categories", controller.listCategories);
adminProductRoutes.post("/categories", controller.addCategory);
adminProductRoutes.put("/categories/:id", controller.updateCategory);
adminProductRoutes.delete("/categories/:id", controller.removeCategory);

// Products
adminProductRoutes.get("/products", controller.listProducts);
adminProductRoutes.post("/products", controller.addProduct);
adminProductRoutes.put("/products/:id", controller.updateProduct);
adminProductRoutes.delete("/products/:id", controller.removeProduct);

export default adminProductRoutes;
