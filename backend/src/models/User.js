import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    hashedPassword: {
      type: String,
      // Không required — Google login không có password
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    avatarUrl: { type: String },
    avatarId:  { type: String },
    bio:       { type: String, maxlength: 500 },
    phone:     { type: String, sparse: true },
    birthday:  { type: Date },
    role: {
      type: String,
      enum: ["customer", "nhanvien", "admin"],
      default: "customer",
    },
    isActive: { type: Boolean, default: true },

    // Google OAuth
    googleId:     { type: String, unique: true, sparse: true },
    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },

    // OTP xác thực Gmail khi đặt hàng (chỉ dùng cho tài khoản local)
    checkoutOtp:        { type: String },
    checkoutOtpExpires: { type: Date   },

    // Đổi email: lưu email mới chờ xác thực OTP
    pendingEmail: { type: String, lowercase: true, trim: true },
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);
export default User;
