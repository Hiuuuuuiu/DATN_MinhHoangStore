import express from "express";
import { getMyAddresses, createAddress, updateAddress, deleteAddress, setDefaultAddress } from "../controllers/addressController.js";

const router = express.Router();

// Tất cả route đều cần đăng nhập (protectedRoute được apply ở server.js trước /api/users)
router.get("/", getMyAddresses);
router.post("/", createAddress);
router.put("/:id", updateAddress);
router.delete("/:id", deleteAddress);
router.patch("/:id/default", setDefaultAddress);

export default router;