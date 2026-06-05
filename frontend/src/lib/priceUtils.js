/**
 * priceUtils.js — Shared price formatting dùng chung toàn bộ dự án.
 * Re-export các hàm từ couponUtils để tránh import từ nhiều file khác nhau.
 */

export const formatPrice = (price) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(price ?? 0);

export const formatPriceShort = (price) =>
  `${new Intl.NumberFormat("vi-VN").format(price ?? 0)}đ`;

// Re-export toàn bộ couponUtils để các component chỉ cần import từ 1 chỗ
export {
  getCouponStatus,
  isCouponActive,
  isCouponApplicable,
  formatCouponValue,
  calcFinalPrice,
  getCheapestVariant,
  calcPriceInfo,
} from "./couponUtils";
