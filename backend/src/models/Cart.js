import mongoose from "mongoose";

const cartItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
  quantity: { type: Number, required: true, min: 1, default: 1 },
  // snapshot tại thời điểm thêm vào giỏ — tránh giá thay đổi sau
  snapshot: {
    name: String,
    slug: String,
    thumbnail: String,
    color: String,
    storage: String,
    price: Number,
    comparePrice: { type: Number, default: 0 },
    maxStock: { type: Number, default: 0 },
  },
});

const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    items: [cartItemSchema],
  },
  { timestamps: true }
);

const Cart = mongoose.model("Cart", cartSchema);
export default Cart;
