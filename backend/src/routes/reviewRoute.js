import express from "express";
import { getReviews, canReview, createReview, deleteMyReview, getAdminReviews, updateReviewStatus } from "../controllers/reviewController.js";
import { protectedRoute, requireRole } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/products/:productId/reviews", getReviews);
router.get("/products/:productId/can-review", protectedRoute, canReview);
router.post("/products/:productId/reviews", protectedRoute, createReview);
router.delete("/reviews/:id", protectedRoute, deleteMyReview);

// admin
router.get("/admin/reviews", protectedRoute, requireRole("admin", "nhanvien"), getAdminReviews);
router.put("/admin/reviews/:id/status", protectedRoute, requireRole("admin", "nhanvien"), updateReviewStatus);

export default router;