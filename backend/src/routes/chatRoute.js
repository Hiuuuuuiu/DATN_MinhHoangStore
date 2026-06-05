import express from "express";
import { protectedRoute, requireRole } from "../middlewares/authMiddleware.js";
import {
  getConversations,
  getMessages,
  sendMessage,
  getUnreadCount,
  getNotifications,
  markNotificationsRead,
} from "../controllers/chatController.js";

const router = express.Router();

// Tất cả routes đều cần đăng nhập
router.use(protectedRoute);

// ─── Conversations (chỉ admin/nhanvien) ──────────────────────────────────────
router.get("/conversations", requireRole("admin", "nhanvien"), getConversations);

// ─── Messages ─────────────────────────────────────────────────────────────────
router.get("/messages/:conversationId", getMessages);
router.post("/messages", sendMessage);
router.get("/messages/unread/count", getUnreadCount);

// ─── Notifications ────────────────────────────────────────────────────────────
router.get("/notifications", getNotifications);
router.patch("/notifications/read", markNotificationsRead);

export default router;
