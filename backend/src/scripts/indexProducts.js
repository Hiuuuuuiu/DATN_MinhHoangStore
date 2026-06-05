/**
 * Script đẩy toàn bộ sản phẩm từ MongoDB vào Meilisearch.
 * Chạy: node src/scripts/indexProducts.js
 *
 * Nên chạy lần đầu setup, hoặc khi cần re-index toàn bộ.
 */
import "dotenv/config";
import mongoose from "mongoose";
import Product from "../models/Product.js";
import Coupon from "../models/Coupon.js";
import "../models/Brand.js";
import { productsIndex, toMeiliDoc, configureMeiliIndex } from "../libs/meili.js";

async function run() {
  // 1. Kết nối MongoDB
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("✅ MongoDB connected");

  // 2. Cấu hình index settings
  await configureMeiliIndex();

  // 3. Lấy toàn bộ sản phẩm published
  const products = await Product.find({ status: "published" })
    .populate("brand", "name slug")
    .lean();

  console.log(`📦 Found ${products.length} published products`);

  if (products.length === 0) {
    console.log("⚠️  Không có sản phẩm nào để index");
    process.exit(0);
  }

  // 4. Lấy toàn bộ coupon active, map theo productId
  const now = new Date();
  const coupons = await Coupon.find({
    isActive: true,
    applicableProducts: { $in: products.map((p) => p._id) },
    $and: [
      { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
      { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
    ],
  }).select("code type value maxDiscount applicableProducts startDate expiresAt isActive");

  const couponMap = {};
  coupons.forEach((c) => {
    c.applicableProducts.forEach((pid) => {
      const key = pid.toString();
      if (!couponMap[key]) couponMap[key] = [];
      couponMap[key].push({
        _id:         c._id,
        code:        c.code,
        type:        c.type,
        value:       c.value,
        maxDiscount: c.maxDiscount,
        isActive:    c.isActive,
        startDate:   c.startDate,
        expiresAt:   c.expiresAt,
      });
    });
  });

  // 5. Map sang Meilisearch document format (kèm activeCoupons)
  const docs = products.map((p) => {
    const key     = p._id.toString();
    const coupons = couponMap[key] || [];
    return toMeiliDoc(p, coupons);
  });

  // 6. Đẩy vào Meilisearch (batch, tự động chia nhỏ)
  const task = await productsIndex().addDocuments(docs, { primaryKey: "id" });
  console.log(`🚀 Indexing task queued: taskUid=${task.taskUid}`);

  // 7. Đợi task hoàn thành
  await productsIndex().waitForTask(task.taskUid);
  console.log(`✅ Done! Indexed ${docs.length} products into Meilisearch`);

  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error("❌ Error:", err);
  process.exit(1);
});
