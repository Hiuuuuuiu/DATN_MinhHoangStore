import express from "express";
import { exportRevenue, exportProducts } from "../controllers/exportController.js";
import { protectedRoute, requireRole } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/revenue",  protectedRoute, requireRole("admin", "nhanvien"), exportRevenue);
router.get("/products", protectedRoute, requireRole("admin", "nhanvien"), exportProducts);

export default router;
