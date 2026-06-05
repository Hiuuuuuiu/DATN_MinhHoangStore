import express from "express";
import {
  getProducts, getProductBySlug, getFeaturedProducts,
  getAdminProducts, createProduct, updateProduct, deleteProduct,
} from "../controllers/productController.js";
import { protectedRoute, requireRole } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/", getProducts);
router.get("/featured", getFeaturedProducts);
router.get("/admin/list", protectedRoute, requireRole("admin", "nhanvien"), getAdminProducts);
router.get("/:slug", getProductBySlug);

router.post("/", protectedRoute, requireRole("admin", "nhanvien"), createProduct);
router.put("/:id", protectedRoute, requireRole("admin", "nhanvien"), updateProduct);
router.delete("/:id", protectedRoute, requireRole("admin"), deleteProduct);

export default router;
