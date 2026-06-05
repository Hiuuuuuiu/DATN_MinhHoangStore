// @ts-nocheck
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Message from "../models/Message.js";
import Notification from "../models/Notification.js";

/**
 * Map lưu socketId theo userId để emit đích danh
 * userSockets: Map<userId_string, Set<socketId>>
 */
const userSockets = new Map();

// Lấy tất cả socket ids của một user
function getSocketIds(userId) {
  return [...(userSockets.get(userId.toString()) || [])];
}

// Gửi notification realtime đến 1 user
function emitToUser(io, userId, event, data) {
  const ids = getSocketIds(userId);
  ids.forEach((sid) => io.to(sid).emit(event, data));
}

// Gửi đến tất cả admin/nhanvien đang online
async function emitToAdmins(io, event, data) {
  const admins = await User.find({ role: { $in: ["admin", "nhanvien"] }, isActive: { $ne: false } }).select("_id");
  admins.forEach(({ _id }) => emitToUser(io, _id, event, data));
}

export function initSocket(server) {
  const io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL,
      credentials: true,
    },
  });

  // ─── Auth middleware ────────────────────────────────────────────────────────
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("No token"));

      const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
      const user = await User.findById(decoded.userId).select("-hashedPassword");
      if (!user) return next(new Error("User not found"));

      socket.user = user;
      next();
    } catch {
      next(new Error("Authentication failed"));
    }
  });

  // ─── Connection ─────────────────────────────────────────────────────────────
  io.on("connection", (socket) => {
    const userId = socket.user._id.toString();

    // Đăng ký socket vào map
    if (!userSockets.has(userId)) userSockets.set(userId, new Set());
    userSockets.get(userId).add(socket.id);

    // Admin/nhanvien join vào room "admins"
    if (["admin", "nhanvien"].includes(socket.user.role)) {
      socket.join("admins");
    }

    // User join vào room riêng của mình
    socket.join(`user_${userId}`);

    // ── Gửi tin nhắn ──────────────────────────────────────────────────────────
    socket.on("chat:send", async ({ conversationId, content }) => {
      try {
        if (!content?.trim()) return;

        // Validate conversationId
        if (socket.user.role === "customer") {
          if (conversationId !== `user_${userId}`) return;
        }

        const message = await Message.create({
          conversationId,
          sender: socket.user._id,
          senderRole: socket.user.role,
          content: content.trim(),
        });

        await message.populate("sender", "displayName avatarUrl role");

        if (socket.user.role === "customer") {
          // Customer gửi → chỉ emit cho admins room, KHÔNG emit lại user_xxx (tránh duplicate)
          io.to("admins").emit("chat:message", message);
          // Confirm lại cho chính customer socket để replace optimistic
          socket.emit("chat:message:sent", message);
        } else {
          // Admin gửi → chỉ emit cho user room
          io.to(conversationId).emit("chat:message", message);
          // Confirm lại cho chính admin socket để replace optimistic
          socket.emit("chat:message:sent", message);
        }

        // ── Tạo notification ─────────────────────────────────────────────────
        if (socket.user.role === "customer") {
          // User gửi → notify tất cả admin qua room (đảm bảo mọi tab đều nhận)
          const admins = await User.find({
            role: { $in: ["admin", "nhanvien"] },
            isActive: { $ne: false },
          }).select("_id");

          const notifications = await Notification.insertMany(
            admins.map((a) => ({
              recipient: a._id,
              type: "new_message",
              title: "Tin nhắn mới",
              body: `${socket.user.displayName}: ${content.trim().substring(0, 80)}`,
              data: { conversationId, messageId: message._id.toString() },
            }))
          );

          // Emit từng notification đúng recipient qua admins room
          // (mỗi admin nhận notification của chính mình, không nhận chéo)
          admins.forEach((a, i) => {
            emitToUser(io, a._id, "notification:new", notifications[i]);
          });
        } else {
          // Admin gửi → notify user trong conversation
          const targetUserId = conversationId.replace("user_", "");
          const notif = await Notification.create({
            recipient: targetUserId,
            type: "admin_message",
            title: "Tin nhắn từ hỗ trợ",
            body: `${socket.user.displayName}: ${content.trim().substring(0, 80)}`,
            data: { conversationId, messageId: message._id.toString() },
          });
          emitToUser(io, targetUserId, "notification:new", notif);
        }

        // Emit badge count update
        if (socket.user.role === "customer") {
          const count = await Message.countDocuments({
            senderRole: "customer",
            isRead: false,
          });
          io.to("admins").emit("chat:unread_count", { count });
        }
      } catch (err) {
        console.error("[Socket] chat:send error", err);
        socket.emit("chat:error", { message: "Lỗi khi gửi tin nhắn" });
      }
    });

    // ── Đánh dấu đã đọc ───────────────────────────────────────────────────────
    socket.on("chat:read", async ({ conversationId }) => {
      try {
        if (socket.user.role === "customer") {
          await Message.updateMany(
            { conversationId, senderRole: { $in: ["admin", "nhanvien"] }, isRead: false },
            { isRead: true }
          );
        } else {
          await Message.updateMany(
            { conversationId, senderRole: "customer", isRead: false },
            { isRead: true }
          );
          // Cập nhật badge cho admin
          const count = await Message.countDocuments({ senderRole: "customer", isRead: false });
          io.to("admins").emit("chat:unread_count", { count });
        }
      } catch (err) {
        console.error("[Socket] chat:read error", err);
      }
    });

    // ── Disconnect ─────────────────────────────────────────────────────────────
    socket.on("disconnect", () => {
      userSockets.get(userId)?.delete(socket.id);
      if (userSockets.get(userId)?.size === 0) userSockets.delete(userId);
    });
  });

  return io;
}

/**
 * Gửi notification đơn hàng — dùng từ orderController
 * io instance được expose qua app.locals
 */
export async function notifyOrderStatus({ io, userId, orderId, orderCode, type, title, body }) {
  const notif = await Notification.create({
    recipient: userId,
    type,
    title,
    body,
    data: { orderId: orderId.toString(), orderCode },
  });
  emitToUser(io, userId, "notification:new", notif);
}

export async function notifyAdminsNewOrder({ io, orderCode, orderId, customerName }) {
  const admins = await User.find({ role: { $in: ["admin", "nhanvien"] }, isActive: { $ne: false } }).select("_id");
  const notifications = await Notification.insertMany(
    admins.map((a) => ({
      recipient: a._id,
      type: "new_order",
      title: "Đơn hàng mới!",
      body: `${customerName} vừa đặt đơn ${orderCode}`,
      data: { orderId: orderId.toString(), orderCode },
    }))
  );
  admins.forEach((a, i) => {
    emitToUser(io, a._id, "notification:new", notifications[i]);
  });
  // Cũng emit event riêng để AdminOrderPage tự reload
  io.to("admins").emit("order:new", { orderId: orderId.toString(), orderCode, customerName });
}

export async function notifyAdminsCancelRequest({ io, orderCode, orderId, customerName }) {
  const admins = await User.find({ role: { $in: ["admin", "nhanvien"] }, isActive: { $ne: false } }).select("_id");
  const notifications = await Notification.insertMany(
    admins.map((a) => ({
      recipient: a._id,
      type: "cancel_request",
      title: "Yêu cầu hủy đơn",
      body: `${customerName} yêu cầu hủy đơn ${orderCode}`,
      data: { orderId: orderId.toString(), orderCode },
    }))
  );
  admins.forEach((a, i) => {
    emitToUser(io, a._id, "notification:new", notifications[i]);
  });
}