import express from "express";
import { getBanners, getBannerById, createBanner, updateBanner } from "../controllers/bannerController.js";
import { protectedRoute, requireRole } from "../middlewares/authMiddleware.js";

const router = express.Router();

// Public — trang chủ cần đọc banner
router.get("/", getBanners);
router.get("/:id", getBannerById);

// Admin only
router.post("/", protectedRoute, requireRole("admin", "nhanvien"), createBanner);
router.put("/:id", protectedRoute, requireRole("admin", "nhanvien"), updateBanner);

export default router;