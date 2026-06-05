import express from "express";
import {
  refreshToken,
  signIn,
  signOut,
  signUp,
  googleSignIn,
  verifyPassword,
  sendChangeEmailOtp,
  changeEmail,
} from "../controllers/authController.js";
import { protectedRoute } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/signup",  signUp);
router.post("/signin",  signIn);
router.post("/signout", signOut);
router.post("/refresh", refreshToken);

// Google OAuth
router.post("/google", googleSignIn);

// Verify password
router.post("/verify-password", protectedRoute, verifyPassword);

// Đổi email (chỉ tài khoản local)
router.post("/send-change-email-otp", protectedRoute, sendChangeEmailOtp);
router.post("/change-email",          protectedRoute, changeEmail);

export default router;
