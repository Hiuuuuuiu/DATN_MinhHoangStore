import express from "express";
import {
  getCart,
  addToCart,
  updateCart,
  removeFromCart,
  clearCart,
} from "../controllers/cartController.js";
import { protectedRoute } from "../middlewares/authMiddleware.js";

const router = express.Router();

// Tất cả cart routes đều cần đăng nhập
router.get("/",        protectedRoute, getCart);
router.post("/add",    protectedRoute, addToCart);
router.put("/update",  protectedRoute, updateCart);
router.delete("/remove", protectedRoute, removeFromCart);
router.delete("/clear",  protectedRoute, clearCart);

export default router;
