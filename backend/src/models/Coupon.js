import mongoose from "mongoose";

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, trim: true },
    type: {
      type: String,
      enum: ["percent", "fixed"],
      required: true,
    },
    value: { type: Number, required: true, min: 0 },
    maxDiscount: { type: Number },
    minOrderValue: { type: Number, default: 0 },
    usedCount: { type: Number, default: 0 },
    usedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    startDate: { type: Date },
    expiresAt: { type: Date },
    isActive: { type: Boolean, default: true },
    // null/empty = áp dụng cho tất cả sản phẩm
    // có id = chỉ áp dụng cho các sản phẩm đó
    applicableProducts: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const Coupon = mongoose.model("Coupon", couponSchema);
export default Coupon;
