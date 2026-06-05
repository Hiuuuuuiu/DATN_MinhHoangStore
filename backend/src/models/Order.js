import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
  variantId: { type: mongoose.Schema.Types.ObjectId },
  name: { type: String, required: true },
  slug: { type: String },
  thumbnail: { type: String },
  color: { type: String },
  storage: { type: String },
  price: { type: Number, required: true },       // giá thực tế tại thời điểm đặt (sau coupon sản phẩm)
  strikePrice: { type: Number },                 // giá gốc trước coupon (để hiển thị gạch)
  quantity: { type: Number, required: true, min: 1 },
});

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    orderCode: { type: String, unique: true },

    items: [orderItemSchema],

    shippingAddress: {
      fullName: { type: String, required: true },
      phone:    { type: String, required: true },
      province: { type: String, required: true },
      district: { type: String, required: true },
      ward:     { type: String, required: true },
      detail:   { type: String, required: true },
    },

    shippingFee:      { type: Number, required: true, default: 0 },
    shippingProvider: { type: String },
    estimatedDelivery:{ type: String },

    subtotal:  { type: Number, required: true },
    discount:  { type: Number, default: 0 },
    total:     { type: Number, required: true },

    couponCode: { type: String },
    coupon:     { type: mongoose.Schema.Types.ObjectId, ref: "Coupon" },

    paymentMethod: {
      type: String,
      enum: ["cod", "vnpay", "zalopay", "momo"],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },
    paymentRef: { type: String },

    status: {
      type: String,
      enum: ["pending", "confirmed", "shipping", "delivered", "cancelled", "cancel_requested"],
      default: "pending",
    },

    note:                { type: String, trim: true },
    cancelReason:        { type: String },
    cancelRequestReason: { type: String }, // lý do khách yêu cầu hủy (chờ admin duyệt)
    cancelRequestedAt:   { type: Date },

    confirmedAt: { type: Date },
    shippedAt:   { type: Date },
    deliveredAt: { type: Date },
    cancelledAt: { type: Date },
  },
  { timestamps: true }
);

orderSchema.pre("save", function (next) {
  if (!this.orderCode) {
    // Dùng giờ Việt Nam (UTC+7) để tránh lệch ngày khi đặt hàng đêm khuya
    const now        = new Date();
    const vnOffset   = 7 * 60; // phút
    const vnTime     = new Date(now.getTime() + vnOffset * 60 * 1000);
    const datePart   = vnTime.toISOString().slice(0, 10).replace(/-/g, "");
    const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
    this.orderCode   = `ORD-${datePart}-${randomPart}`;
  }
  next();
});

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1 });
orderSchema.index({ createdAt: -1 });

const Order = mongoose.model("Order", orderSchema);
export default Order;
