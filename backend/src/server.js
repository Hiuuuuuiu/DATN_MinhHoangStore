import "dotenv/config";
import express from "express";
import { createServer } from "http";
import cookieParser from "cookie-parser";
import cors from "cors";
import { connectDB } from "./libs/db.js";
import { initSocket } from "./libs/socket.js";

import authRoute from "./routes/authRoute.js";
import userRoute from "./routes/userRoute.js";
import brandRoute from "./routes/brandRoute.js";
import bannerRoute from "./routes/bannerRoute.js";
import productRoute from "./routes/productRoute.js";
import reviewRoute from "./routes/reviewRoute.js";
import couponRoute from "./routes/couponRoute.js";
import orderRoute from "./routes/orderRoute.js";
import adminUserRoute from "./routes/adminUserRoute.js";
import exportRoute from "./routes/exportRoute.js";
import uploadRoute from "./routes/uploadRoute.js";
import addressRoute from "./routes/addressRoute.js";
import behaviourRoute from "./routes/behaviourRoute.js";
import cartRoute from "./routes/cartRoute.js";
import vnpayRoute from "./routes/vnpayRoute.js";
import emailOtpRoute from "./routes/emailOtpRoute.js";
import searchRoute from "./routes/searchRoute.js";
import chatRoute from "./routes/chatRoute.js";           // ← MỚI
import { protectedRoute } from "./middlewares/authMiddleware.js";

const app    = express();
const server = createServer(app);           // ← Wrap với http.createServer
const PORT   = process.env.PORT || 5001;

app.use(express.json({ limit: "50mb" }));
app.use(cookieParser());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));

// ─── Init Socket.IO ────────────────────────────────────────────────────────────
const io = initSocket(server);
app.locals.io = io;                         // ← Expose io cho controllers

// ─── Public routes ─────────────────────────────────────────────────────────────
app.use("/api/auth",     authRoute);
app.use("/api/brands",   brandRoute);
app.use("/api/banners",  bannerRoute);
app.use("/api/products", productRoute);
app.use("/api/search",   searchRoute);

// ─── Behaviour ─────────────────────────────────────────────────────────────────
app.use("/api/behaviour", behaviourRoute);

// ─── Mixed public/protected ────────────────────────────────────────────────────
app.use("/api/coupons", couponRoute);
app.use("/api/orders",  orderRoute);
app.use("/api/cart",    cartRoute);

// ─── VNPay ─────────────────────────────────────────────────────────────────────
app.use("/api/vnpay", vnpayRoute);

// ─── Admin ─────────────────────────────────────────────────────────────────────
app.use("/api/admin/users", adminUserRoute);
app.use("/api/export",      exportRoute);
app.use("/api/upload",      uploadRoute);

// ─── Protected user routes ─────────────────────────────────────────────────────
app.use("/api", reviewRoute);
app.use(protectedRoute);
app.use("/api/users",     userRoute);
app.use("/api/addresses", addressRoute);
app.use("/api/email-otp", emailOtpRoute);
app.use("/api/chat",      chatRoute);       // ← MỚI

connectDB().then(() => {
  server.listen(PORT, () => console.log(`Server running on port ${PORT}`));  // ← server.listen thay vì app.listen
});