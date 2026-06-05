import mongoose from "mongoose";

const brandSchema = new mongoose.Schema(
  {
    name:         { type: String, required: true, unique: true, trim: true },
    slug:         { type: String, required: true, unique: true, lowercase: true, trim: true },
    logoUrl:      { type: String },
    logoId:       { type: String }, // Cloudinary public_id – logo nhỏ
    thumbnailUrl: { type: String }, // Ảnh banner cho trang brand (khách hàng)
    thumbnailId:  { type: String }, // Cloudinary public_id – banner
    description:  { type: String, trim: true },
    isActive:     { type: Boolean, default: true },
    country:      { type: String, trim: true },
    sortOrder:    { type: Number, default: 0 },
  },
  { timestamps: true }
);

const Brand = mongoose.model("Brand", brandSchema);
export default Brand;
