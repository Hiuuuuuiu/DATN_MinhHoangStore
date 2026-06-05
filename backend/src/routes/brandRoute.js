import express from "express";
import {
  getBrands, getBrandById, getBrandBySlug,
  createBrand, updateBrand, deleteBrand,
} from "../controllers/brandController.js";
import { protectedRoute, requireRole } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/",           getBrands);
router.get("/slug/:slug", getBrandBySlug);
router.get("/:id",        getBrandById);
router.post("/",          protectedRoute, requireRole("admin"), createBrand);
router.put("/:id",        protectedRoute, requireRole("admin"), updateBrand);
router.delete("/:id",     protectedRoute, requireRole("admin"), deleteBrand);

export default router;
