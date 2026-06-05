import mongoose from "mongoose";

const variantSchema = new mongoose.Schema({
  color: { type: String, required: true, trim: true },
  colorHex: { type: String, trim: true, default: "#000000" },
  storage: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  comparePrice: { type: Number, min: 0 },
  stock: { type: Number, required: true, min: 0, default: 0 },
  sku: { type: String, trim: true },
  images: [{ type: String }],
  imageIds: [{ type: String }],
});

// Block-based description schema (Notion-style)
const descriptionBlockSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["heading", "paragraph", "image"],
      required: true,
    },
    content: { type: String, default: "" }, // text for heading/paragraph, URL for image
    imageId: { type: String, default: "" }, // Cloudinary publicId for image blocks
    alt: { type: String, default: "" },
    caption: { type: String, default: "" },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    brand: { type: mongoose.Schema.Types.ObjectId, ref: "Brand", required: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },

    // ── Origin / Region ───────────────────────────────────────────────────
    originType: {
      type: String,
      enum: ["chinh_hang_vna", "nhap_khau"],
      default: "chinh_hang_vna",
    },
    // Only relevant when originType === "nhap_khau"
    regionCode: {
      type: String,
      enum: ["LL/A", "ZP/A", "J/A", ""],
      default: "",
    },

    // ── Block-based description ───────────────────────────────────────────
    description: {
      type: [descriptionBlockSchema],
      default: [],
    },

    status: {
      type: String,
      enum: ["draft", "published", "discontinued"],
      default: "draft",
    },
    specs: {
      screen: { type: String },
      chipset: { type: String },
      ram: { type: String },
      battery: { type: String },
      charging: { type: String },
      camera: { type: String },
      frontCamera: { type: String },
      os: { type: String },
      sim: { type: String },
      connectivity: [{ type: String }],
      dimensions: { type: String },
      weight: { type: Number },
      waterResistance: { type: String },
    },
    variants: [variantSchema],
    thumbnail: { type: String },
    thumbnailId: { type: String },
    images: [{ type: String }],
    imageIds: [{ type: String }],
    tags: [{ type: String }],
    avgRating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

productSchema.index({ name: "text", tags: "text" });
productSchema.index({ brand: 1, status: 1 });
productSchema.index({ "variants.price": 1 });
productSchema.index({ originType: 1, regionCode: 1 });

const Product = mongoose.model("Product", productSchema);
export default Product;
