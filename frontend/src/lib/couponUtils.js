// ─── Shared coupon utilities ──────────────────────────────────────────────────

/**
 * Trả về trạng thái chi tiết của một coupon.
 * @param {object} c - coupon object
 * @returns {{ status: "active"|"upcoming"|"expired"|"inactive", label: string, variant: string }}
 */
export function getCouponStatus(c) {
  const now = new Date();
  if (!c?.isActive) return { status: "inactive", label: "Đã tắt", variant: "secondary" };
  if (c.expiresAt && new Date(c.expiresAt) < now)
    return { status: "expired", label: "Đã hết hạn", variant: "destructive" };
  if (c.startDate && new Date(c.startDate) > now)
    return { status: "upcoming", label: "Sắp diễn ra", variant: "warning" };
  return { status: "active", label: "Đang hoạt động", variant: "success" };
}

/**
 * Kiểm tra coupon có đang tính tiền không (status = active).
 * Dùng để tính giá hiển thị trên ProductCard.
 */
export function isCouponActive(c) {
  return getCouponStatus(c).status === "active";
}

/**
 * Kiểm tra coupon có thể áp vào sản phẩm không.
 * Cho phép cả mã "sắp diễn ra" — admin chuẩn bị trước, đến ngày mới tính tiền.
 */
export function isCouponApplicable(c) {
  const { status } = getCouponStatus(c);
  return status === "active" || status === "upcoming";
}

/**
 * Format giá trị coupon thành chuỗi hiển thị.
 * @param {object} c - coupon object
 */
export function formatCouponValue(c) {
  if (!c) return "";
  return c.type === "percent"
    ? `${c.value}%`
    : `${c.value.toLocaleString("vi-VN")}đ`;
}

/**
 * Tính giá cuối của một sản phẩm sau khi áp tất cả coupon đang có hiệu lực.
 * Chỉ dùng coupon active (đang trong thời gian), không tính coupon sắp tới.
 * @param {number} price - giá gốc
 * @param {object[]} activeCoupons - danh sách coupon đang hiệu lực
 */
export function calcFinalPrice(price, activeCoupons = []) {
  if (!activeCoupons.length) return price;
  const afterPercent = activeCoupons
    .filter(c => c.type === "percent")
    .reduce((p, c) => p * (1 - c.value / 100), price);
  return activeCoupons
    .filter(c => c.type === "fixed")
    .reduce((p, c) => Math.max(0, p - c.value), afterPercent);
}

/**
 * Lấy variant rẻ nhất của sản phẩm.
 * @param {object} product
 */
export function getCheapestVariant(product) {
  if (!product?.variants?.length) return null;
  return product.variants.reduce((a, b) => ((a?.price ?? Infinity) < (b?.price ?? Infinity) ? a : b));
}

/**
 * Tính toán thông tin giá hiển thị — dùng chung ở mọi nơi (ProductCard, VariantPicker, SearchModal...).
 * @param {number}   basePrice     - giá bán gốc của variant
 * @param {number}   comparePrice  - giá so sánh (giá cũ gạch chân); 0/null nếu không có
 * @param {object[]} activeCoupons - danh sách coupon ĐÃ được filter isCouponActive trước
 * @returns {{ finalPrice: number, strikePrice: number|null, badge: {label,bg,color}|null, savings: number }}
 */
export function calcPriceInfo(basePrice, comparePrice, activeCoupons = []) {
  const hasCoupon = activeCoupons.length > 0;
  const cp = comparePrice > basePrice ? comparePrice : null;

  const finalPrice = hasCoupon ? calcFinalPrice(basePrice, activeCoupons) : basePrice;

  // giá gạch chân
  const strikePrice = hasCoupon
    ? (finalPrice < basePrice ? basePrice : null)
    : cp;

  // badge
  let badge = null;
  if (hasCoupon && finalPrice < (cp ?? basePrice)) {
    const ref = cp ?? basePrice;
    const pct = Math.round(((ref - finalPrice) / ref) * 100);
    if (pct > 0) badge = { label: `Giảm ${pct}%`, bg: "#ef4444", color: "#fff" };
  } else if (!hasCoupon && cp) {
    const savings = cp - basePrice;
    if (savings > 0)
      badge = {
        label: `Tiết kiệm ${new Intl.NumberFormat("vi-VN").format(savings)}đ`,
        bg: "#7c3aed",
        color: "#fff",
      };
  }

  // số tiền tiết kiệm thực tế
  const savings = hasCoupon
    ? Math.max(0, (cp ?? basePrice) - finalPrice)
    : cp ? cp - basePrice : 0;

  return { finalPrice, strikePrice, badge, savings };
}
