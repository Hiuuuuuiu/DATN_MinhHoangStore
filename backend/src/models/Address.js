import mongoose from "mongoose";

const addressSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    province: { type: String, required: true }, // tên tỉnh
    district: { type: String, required: true }, // tên quận
    ward: { type: String, required: true },     // tên phường
    // ID dùng cho GHN API tính phí ship
    provinceId: { type: Number },
    districtId: { type: Number },
    wardCode: { type: String },
    detail: { type: String, required: true, trim: true }, // số nhà, tên đường
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

addressSchema.index({ user: 1 });

const Address = mongoose.model("Address", addressSchema);
export default Address;
