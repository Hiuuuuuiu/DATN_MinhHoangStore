import express from "express";
import { createVnpayUrl, vnpayIPN, vnpayReturn } from "../controllers/vnpayController.js";
import { protectedRoute } from "../middlewares/authMiddleware.js";

const router = express.Router();

// Tạo URL thanh toán (user đã login)
router.post("/create-payment-url", protectedRoute, createVnpayUrl);

// IPN — VNPay server gọi (không cần auth)
router.get("/ipn", vnpayIPN);

// Return — FE gửi rawSearch (window.location.search) qua POST body
// để tránh axios serialize/deserialize làm sai chữ ký VNPay
router.post("/return", vnpayReturn);

export default router;