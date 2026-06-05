import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    // Cuộc hội thoại giữa user và admin
    conversationId: {
      type: String,
      required: true,
      index: true,
      // Format: "user_{userId}" — mỗi user có 1 conversation với admin
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    senderRole: {
      type: String,
      enum: ["customer", "admin", "nhanvien"],
      required: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });

const Message = mongoose.model("Message", messageSchema);
export default Message;
