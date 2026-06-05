// @ts-nocheck
import Message from "../models/Message.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import {asyncHandler} from "../utils/asyncHandler.js";

// ─── Lấy danh sách conversations (admin/nhanvien) ────────────────────────────
export const getConversations = asyncHandler(async (req, res) => {
  // Lấy tất cả unique conversationId + tin nhắn cuối + số chưa đọc
  const conversations = await Message.aggregate([
    {
      $group: {
        _id: "$conversationId",
        lastMessage: { $last: "$$ROOT" },
        unreadCount: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ["$isRead", false] }, { $eq: ["$senderRole", "customer"] }] },
              1,
              0,
            ],
          },
        },
      },
    },
    { $sort: { "lastMessage.createdAt": -1 } },
  ]);

  // Lấy thông tin user cho từng conversation
  const enriched = await Promise.all(
    conversations.map(async (conv) => {
      const userId = conv._id.replace("user_", "");
      const user = await User.findById(userId).select("displayName avatarUrl email");
      return {
        conversationId: conv._id,
        user,
        lastMessage: conv.lastMessage,
        unreadCount: conv.unreadCount,
      };
    })
  );

  res.json(enriched);
});

// ─── Lấy messages của 1 conversation ─────────────────────────────────────────
export const getMessages = asyncHandler(async (req, res) => {
  const { conversationId } = req.params;
  const page  = parseInt(req.query.page)  || 1;
  const limit = parseInt(req.query.limit) || 50;
  const skip  = (page - 1) * limit;

  // Nếu là customer thì chỉ được xem conversation của chính mình
  if (req.user.role === "customer") {
    const expectedId = `user_${req.user._id}`;
    if (conversationId !== expectedId) {
      return res.status(403).json({ message: "Không có quyền truy cập" });
    }
  }

  const [messages, total] = await Promise.all([
    Message.find({ conversationId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("sender", "displayName avatarUrl role"),
    Message.countDocuments({ conversationId }),
  ]);

  // Đánh dấu đã đọc
  if (req.user.role !== "customer") {
    // Admin đọc → đánh dấu tất cả tin của customer là đã đọc
    await Message.updateMany(
      { conversationId, senderRole: "customer", isRead: false },
      { isRead: true }
    );
  } else {
    // Customer đọc → đánh dấu tin của admin là đã đọc
    await Message.updateMany(
      { conversationId, senderRole: { $in: ["admin", "nhanvien"] }, isRead: false },
      { isRead: true }
    );
  }

  res.json({
    messages: messages.reverse(), // trả theo thứ tự cũ nhất → mới nhất
    total,
    page,
    totalPages: Math.ceil(total / limit),
  });
});

// ─── Gửi tin nhắn (REST fallback, main qua socket) ───────────────────────────
export const sendMessage = asyncHandler(async (req, res) => {
  const { conversationId, content } = req.body;

  if (!content?.trim()) {
    return res.status(400).json({ message: "Nội dung tin nhắn không được để trống" });
  }

  // Validate conversationId
  if (req.user.role === "customer") {
    const expectedId = `user_${req.user._id}`;
    if (conversationId !== expectedId) {
      return res.status(403).json({ message: "Không có quyền" });
    }
  }

  const message = await Message.create({
    conversationId,
    sender: req.user._id,
    senderRole: req.user.role,
    content: content.trim(),
  });

  await message.populate("sender", "displayName avatarUrl role");
  res.status(201).json(message);
});

// ─── Đếm tin chưa đọc (dùng cho badge) ──────────────────────────────────────
export const getUnreadCount = asyncHandler(async (req, res) => {
  let query;

  if (req.user.role === "customer") {
    // Customer: đếm tin admin gửi chưa đọc
    query = {
      conversationId: `user_${req.user._id}`,
      senderRole: { $in: ["admin", "nhanvien"] },
      isRead: false,
    };
  } else {
    // Admin/nhanvien: đếm tin customer gửi chưa đọc (toàn bộ)
    query = { senderRole: "customer", isRead: false };
  }

  const count = await Message.countDocuments(query);
  res.json({ count });
});

// ─── Notifications ────────────────────────────────────────────────────────────
export const getNotifications = asyncHandler(async (req, res) => {
  const page  = parseInt(req.query.page)  || 1;
  const limit = parseInt(req.query.limit) || 20;
  const skip  = (page - 1) * limit;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find({ recipient: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Notification.countDocuments({ recipient: req.user._id }),
    Notification.countDocuments({ recipient: req.user._id, isRead: false }),
  ]);

  res.json({ notifications, total, unreadCount, page, totalPages: Math.ceil(total / limit) });
});

export const markNotificationsRead = asyncHandler(async (req, res) => {
  const { ids } = req.body; // array of notification ids, hoặc rỗng = mark all

  if (ids && ids.length > 0) {
    await Notification.updateMany(
      { _id: { $in: ids }, recipient: req.user._id },
      { isRead: true }
    );
  } else {
    await Notification.updateMany({ recipient: req.user._id }, { isRead: true });
  }

  const unreadCount = await Notification.countDocuments({ recipient: req.user._id, isRead: false });
  res.json({ success: true, unreadCount });
});
