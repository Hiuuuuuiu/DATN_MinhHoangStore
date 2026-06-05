/**
 * couponMap.js — Shared helper to fetch active coupons for a list of products.
 * Single source of truth; used by cartController, productController, behaviourController.
 */

import Coupon from "../models/Coupon.js";

/**
 * Lấy coupon đang active cho danh sách productId và build map.
 * @param {string[]} productIds
 * @returns {Promise<Record<string, Array>>} map productId (string) → coupon[]
 */
export async function getActiveCouponMap(productIds) {
  if (!productIds?.length) return {};
  const now = new Date();
  const coupons = await Coupon.find({
    isActive: true,
    applicableProducts: { $in: productIds },
    $and: [
      { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
      { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
    ],
  }).select("code type value maxDiscount applicableProducts startDate expiresAt isActive");

  const map = {};
  coupons.forEach((c) => {
    c.applicableProducts.forEach((pid) => {
      const key = pid.toString();
      if (!map[key]) map[key] = [];
      map[key].push({
        _id:        c._id,
        code:       c.code,
        type:       c.type,
        value:      c.value,
        maxDiscount: c.maxDiscount,
        isActive:   c.isActive,
        startDate:  c.startDate,
        expiresAt:  c.expiresAt,
      });
    });
  });
  return map;
}
