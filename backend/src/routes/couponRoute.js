import express from "express";
import { getCoupons, createCoupon, updateCoupon, deleteCoupon, validateCoupon } from "../controllers/couponController.js";
import { protectedRoute, requireRole } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/validate", protectedRoute, validateCoupon);

// admin
router.get("/", protectedRoute, requireRole("admin", "nhanvien"), getCoupons);
router.post("/", protectedRoute, requireRole("admin"), createCoupon);
router.put("/:id", protectedRoute, requireRole("admin"), updateCoupon);
router.delete("/:id", protectedRoute, requireRole("admin"), deleteCoupon);

export default router;
