import express from "express";
import { uploadImage, deleteImage } from "../controllers/uploadController.js";
import { protectedRoute, requireRole } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/", protectedRoute, requireRole("admin", "nhanvien"), uploadImage);
router.delete("/", protectedRoute, requireRole("admin", "nhanvien"), deleteImage);

export default router;