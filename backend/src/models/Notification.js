import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    recipientRole: {
      type: String,
      enum: ["customer", "admin", "nhanvien"],
      // null = broadcast to all admins/nhanvien
    },
    type: {
      type: String,
      enum: [
        "new_order",          // admin nhận: có đơn hàng mới
        "order_status",       // user nhận: đơn hàng được cập nhật
        "new_message",        // admin nhận: user gửi tin nhắn mới
        "admin_message",      // user nhận: admin gửi tin nhắn mới
        "cancel_request",     // admin nhận: user yêu cầu hủy đơn
      ],
      required: true,
    },
    title: { type: String, required: true },
    body:  { type: String, required: true },
    data: {
      orderId:        { type: String },
      orderCode:      { type: String },
      conversationId: { type: String },
      messageId:      { type: String },
    },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, isRead: 1 });

const Notification = mongoose.model("Notification", notificationSchema);
export default Notification;
