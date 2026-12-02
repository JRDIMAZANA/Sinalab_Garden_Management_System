import express from "express";
import * as userController from "../controllers/userController.js";
import { authenticateToken, authorizeSystem } from "../services/authServices.js";

const userRoutes = express.Router();

userRoutes.post("/login", userController.login);
userRoutes.get("/me", authenticateToken, userController.currentUser);
userRoutes.get("/all", authenticateToken, authorizeSystem("admin"), userController.listAccounts);
userRoutes.post("/new", authenticateToken, authorizeSystem("admin"), userController.createAccount);

export default userRoutes;
