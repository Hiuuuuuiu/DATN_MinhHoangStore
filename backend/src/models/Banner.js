import mongoose from "mongoose";

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true },
    imageUrl: { type: String, required: true },
    imageId: { type: String }, // Cloudinary public_id
    linkUrl: { type: String, trim: true }, // URL khi click vào banner
    linkLabel: { type: String, trim: true }, // Text của nút CTA
    position: {
      type: String,
      enum: ["hero", "promo", "sidebar"],
      default: "hero",
    },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
    startDate: { type: Date },
    endDate: { type: Date },
  },
  { timestamps: true }
);

const Banner = mongoose.model("Banner", bannerSchema);
export default Banner;
