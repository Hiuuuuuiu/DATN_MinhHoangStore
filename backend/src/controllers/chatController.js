// @ts-nocheck
import Message from "../models/Message.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import {asyncHandler} from "../utils/asyncHandler.js";

// Thống kê danh sách các cuộc hội thoại kèm tin nhắn cuối cùng và số lượng tin chưa đọc dành cho quản trị viên hoặc nhân viên
export const getConversations = asyncHandler(async (req, res) => {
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

// Lấy danh sách tin nhắn theo phân trang của một cuộc hội thoại cụ thể và tự động cập nhật trạng thái đã đọc cho các tin nhắn đối phương gửi
export const getMessages = asyncHandler(async (req, res) => {
  const { conversationId } = req.params;
  const page  = parseInt(req.query.page)  || 1;
  const limit = parseInt(req.query.limit) || 50;
  const skip  = (page - 1) * limit;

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

  if (req.user.role !== "customer") {
    await Message.updateMany(
      { conversationId, senderRole: "customer", isRead: false },
      { isRead: true }
    );
  } else {
    await Message.updateMany(
      { conversationId, senderRole: { $in: ["admin", "nhanvien"] }, isRead: false },
      { isRead: true }
    );
  }

  res.json({
    messages: messages.reverse(),
    total,
    page,
    totalPages: Math.ceil(total / limit),
  });
});

// Khởi tạo và lưu một tin nhắn mới vào cuộc hội thoại thông qua phương thức REST API dự phòng
export const sendMessage = asyncHandler(async (req, res) => {
  const { conversationId, content } = req.body;

  if (!content?.trim()) {
    return res.status(400).json({ message: "Nội dung tin nhắn không được để trống" });
  }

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

// Đếm tổng số lượng tin nhắn chưa đọc dựa trên vai trò của người dùng hiện tại để hiển thị huy hiệu thông báo
export const getUnreadCount = asyncHandler(async (req, res) => {
  let query;

  if (req.user.role === "customer") {
    query = {
      conversationId: `user_${req.user._id}`,
      senderRole: { $in: ["admin", "nhanvien"] },
      isRead: false,
    };
  } else {
    query = { senderRole: "customer", isRead: false };
  }

  const count = await Message.countDocuments(query);
  res.json({ count });
});

// Lấy danh sách các thông báo cá nhân của người dùng kèm theo tổng số lượng thông báo và số lượng chưa đọc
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

// Cập nhật trạng thái đã đọc cho các thông báo được chỉ định hoặc toàn bộ thông báo của người dùng hiện tại
export const markNotificationsRead = asyncHandler(async (req, res) => {
  const { ids } = req.body;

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