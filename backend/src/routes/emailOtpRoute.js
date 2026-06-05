import express from "express";
import { sendEmailOtp, verifyEmailOtp } from "../controllers/emailOtpController.js";
import { protectedRoute } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/send",   protectedRoute, sendEmailOtp);
router.post("/verify", protectedRoute, verifyEmailOtp);

export default router;
