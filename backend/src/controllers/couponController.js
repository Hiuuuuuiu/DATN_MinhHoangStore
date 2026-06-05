import Coupon from "../models/Coupon.js";
import Product from "../models/Product.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { paginate } from "../utils/paginate.js";
import { syncProductsWithCoupons } from "../libs/meili.js";

// ─── Helper: re-sync Meili cho các products liên quan tới coupon ───────────────
async function resyncCouponProducts(productIds) {
  if (!productIds?.length) return;
  const now = new Date();
  const products = await Product.find({ _id: { $in: productIds }, status: "published" })
    .populate("brand", "name slug").lean();
  if (!products.length) return;

  // Build coupon map cho các product này
  const coupons = await Coupon.find({
    isActive: true,
    applicableProducts: { $in: productIds },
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
      couponMap[key].push({ _id: c._id, code: c.code, type: c.type, value: c.value,
        maxDiscount: c.maxDiscount, isActive: c.isActive,
        startDate: c.startDate, expiresAt: c.expiresAt });
    });
  });

  await syncProductsWithCoupons(products, couponMap);
}

// ─── ADMIN ────────────────────────────────────────────────────────────────────

export const getCoupons = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, isActive } = req.query;
  const filter = {};
  if (isActive !== undefined) filter.isActive = isActive === "true";

  const { docs: coupons, total, totalPages } = await paginate(Coupon, filter, {
    page, limit,
    populate: [{ path: "applicableProducts", select: "name thumbnail slug" }],
  });
  return res.json({ coupons, total, page: Number(page), totalPages });
});

export const createCoupon = asyncHandler(async (req, res) => {
  const { code, description, type, value, maxDiscount, minOrderValue, startDate, expiresAt, applicableProducts } = req.body;
  if (!code || !type || value == null) return res.status(400).json({ message: "Thiếu thông tin bắt buộc" });

  const existing = await Coupon.findOne({ code: code.toUpperCase() });
  if (existing) return res.status(409).json({ message: "Mã giảm giá đã tồn tại" });

  const coupon = await Coupon.create({
    code, description, type, value, maxDiscount, minOrderValue,
    startDate, expiresAt,
    applicableProducts: applicableProducts || [],
    createdBy: req.user._id,
  });
  await coupon.populate("applicableProducts", "name thumbnail slug");
  resyncCouponProducts(coupon.applicableProducts.map((p) => p._id)).catch(console.warn);
  return res.status(201).json({ message: "Tạo mã thành công", coupon });
});

export const updateCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
    .populate("applicableProducts", "name thumbnail slug");
  if (!coupon) return res.status(404).json({ message: "Không tìm thấy mã" });
  resyncCouponProducts(coupon.applicableProducts.map((p) => p._id)).catch(console.warn);
  return res.json({ message: "Cập nhật thành công", coupon });
});

export const deleteCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id);
  if (!coupon) return res.status(404).json({ message: "Không tìm thấy mã" });
  resyncCouponProducts(coupon.applicableProducts).catch(console.warn);
  return res.sendStatus(204);
});

// ─── PUBLIC ───────────────────────────────────────────────────────────────────

export const validateCoupon = asyncHandler(async (req, res) => {
  const { code, orderTotal, productIds } = req.body;
  if (!code) return res.status(400).json({ message: "Thiếu mã giảm giá" });

  const coupon = await Coupon.findOne({ code: code.toUpperCase(), isActive: true });
  if (!coupon) return res.status(404).json({ message: "Mã không tồn tại hoặc đã bị vô hiệu hoá" });

  const now = new Date();
  if (coupon.startDate && coupon.startDate > now) return res.status(400).json({ message: "Mã chưa có hiệu lực" });
  if (coupon.expiresAt && coupon.expiresAt < now) return res.status(400).json({ message: "Mã đã hết hạn" });

  if (coupon.applicableProducts?.length > 0 && productIds?.length > 0) {
    const applicable = coupon.applicableProducts.map((id) => id.toString());
    const hasMatch   = productIds.some((id) => applicable.includes(id.toString()));
    if (!hasMatch) return res.status(400).json({ message: "Mã này không áp dụng cho sản phẩm trong giỏ hàng" });
  }

  if (orderTotal < coupon.minOrderValue) {
    return res.status(400).json({
      message: `Đơn hàng tối thiểu ${coupon.minOrderValue.toLocaleString("vi-VN")}đ để dùng mã này`,
    });
  }

  let discountAmount = coupon.type === "percent"
    ? (orderTotal * coupon.value) / 100
    : coupon.value;
  if (coupon.maxDiscount) discountAmount = Math.min(discountAmount, coupon.maxDiscount);
  discountAmount = Math.min(discountAmount, orderTotal);

  return res.json({
    valid: true,
    coupon: { _id: coupon._id, code: coupon.code, type: coupon.type, value: coupon.value },
    discountAmount,
  });
});
