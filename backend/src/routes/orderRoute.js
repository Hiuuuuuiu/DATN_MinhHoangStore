import express from "express";
import {
  createOrder, getMyOrders, getMyOrderById, cancelMyOrder,
  getAdminOrders, getAdminOrderById, updateOrderStatus,
  getRevenueStats, getRevenueDetail, getUserRecommendations,
  cancelUnpaidVnpayOrders, approveCancelOrder, rejectCancelOrder,
} from "../controllers/orderController.js";
import { protectedRoute, requireRole } from "../middlewares/authMiddleware.js";

const router = express.Router();

// user
router.post("/", protectedRoute, createOrder);
router.get("/my", protectedRoute, getMyOrders);
router.get("/my/:id", protectedRoute, getMyOrderById);
router.put("/my/:id/cancel", protectedRoute, cancelMyOrder);
router.get("/recommendations", protectedRoute, getUserRecommendations);

// admin
router.get("/admin", protectedRoute, requireRole("admin", "nhanvien"), getAdminOrders);
router.get("/admin/revenue", protectedRoute, requireRole("admin", "nhanvien"), getRevenueStats);
router.get("/admin/revenue/detail", protectedRoute, requireRole("admin", "nhanvien"), getRevenueDetail);
router.get("/admin/:id", protectedRoute, requireRole("admin", "nhanvien"), getAdminOrderById);
router.put("/admin/:id/status", protectedRoute, requireRole("admin", "nhanvien"), updateOrderStatus);
router.put("/admin/:id/approve-cancel", protectedRoute, requireRole("admin", "nhanvien"), approveCancelOrder);
router.put("/admin/:id/reject-cancel", protectedRoute, requireRole("admin", "nhanvien"), rejectCancelOrder);
// Cleanup: huỷ đơn VNPay quá hạn chưa thanh toán (gọi thủ công hoặc cron)
router.post("/admin/cancel-unpaid-vnpay", protectedRoute, requireRole("admin"), cancelUnpaidVnpayOrders);

export default router;
