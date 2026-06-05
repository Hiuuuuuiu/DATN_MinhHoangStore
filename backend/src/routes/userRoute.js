import express from "express";
import { authMe, updateMe } from "../controllers/userController.js";
import { protectedRoute } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/me", authMe);
router.put("/me", protectedRoute, updateMe);

export default router;
