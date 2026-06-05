import express from "express";
import {
  getUsers, getUserById, createUser, updateUserRole, resetUserPassword,
  updateMyProfile, changeMyPassword,
} from "../controllers/adminUserController.js";
import { protectedRoute, requireRole } from "../middlewares/authMiddleware.js";

const router = express.Router();

// Tự cập nhật thông tin bản thân (admin/nhanvien đều được)
router.put("/me/profile", protectedRoute, requireRole("admin", "nhanvien"), updateMyProfile);
router.put("/me/password", protectedRoute, requireRole("admin", "nhanvien"), changeMyPassword);

// Quản lý users — chỉ admin hoặc nhân viên
router.get("/", protectedRoute, requireRole("admin", "nhanvien"), getUsers);
router.get("/:id", protectedRoute, requireRole("admin", "nhanvien"), getUserById);
router.post("/", protectedRoute, requireRole("admin"), createUser);
router.put("/:id", protectedRoute, requireRole("admin"), updateUserRole);
router.put("/:id/reset-password", protectedRoute, requireRole("admin"), resetUserPassword);

export default router;
