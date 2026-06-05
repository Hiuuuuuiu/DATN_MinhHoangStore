import mongoose from "mongoose";

const pendingVnpayPaymentSchema = new mongoose.Schema(
  {
    txnRef:      { type: String, required: true, unique: true },
    user:        { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    orderData:   { type: mongoose.Schema.Types.Mixed, required: true }, // toàn bộ data để tạo Order
    amount:      { type: Number, required: true },
    expireAt:    { type: Date, default: () => new Date(Date.now() + 30 * 60 * 1000) },
  },
  { timestamps: true }
);

pendingVnpayPaymentSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

const PendingVnpayPayment = mongoose.model("PendingVnpayPayment", pendingVnpayPaymentSchema);
export default PendingVnpayPayment;
