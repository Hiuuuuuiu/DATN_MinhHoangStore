/**
 * couponPrice.js — Shared coupon price calculation for backend.
 * Single source of truth; used by cartController, orderController, etc.
 */

/**
 * Tính giá cuối sau khi áp tất cả coupon đang có hiệu lực.
 * Áp percent trước, fixed sau.
 * @param {number} price
 * @param {Array<{type: string, value: number}>} activeCoupons
 * @returns {number}
 */
export function calcFinalPrice(price, activeCoupons = []) {
  if (!activeCoupons.length) return price;
  const afterPercent = activeCoupons
    .filter((c) => c.type === "percent")
    .reduce((p, c) => p * (1 - c.value / 100), price);
  return activeCoupons
    .filter((c) => c.type === "fixed")
    .reduce((p, c) => Math.max(0, p - c.value), afterPercent);
}
