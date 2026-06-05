import mongoose from "mongoose";

const userBehaviourSchema = new mongoose.Schema(
  {
    user:      { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    product:   { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    eventType: { type: String, enum: ["view", "cart", "purchase"], required: true },
    productSnapshot: {
      name:      { type: String },
      brand:     { type: mongoose.Schema.Types.ObjectId, ref: "Brand" },
      thumbnail: { type: String },
      minPrice:  { type: Number },
    },
    variantId: { type: mongoose.Schema.Types.ObjectId },
    meta: { type: mongoose.Schema.Types.Mixed },         
  },
  {
    timestamps: true,
  }
);

userBehaviourSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });
userBehaviourSchema.index({ user: 1, product: 1, eventType: 1 });
userBehaviourSchema.index({ user: 1, createdAt: -1 });
userBehaviourSchema.index({ product: 1, eventType: 1 });

const UserBehaviour = mongoose.model("UserBehaviour", userBehaviourSchema);
export default UserBehaviour;
