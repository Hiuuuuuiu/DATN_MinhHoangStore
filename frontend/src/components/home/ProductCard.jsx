import { Link } from "react-router";
import { Star } from "lucide-react";
import { isCouponActive, getCheapestVariant, calcPriceInfo } from "@/lib/couponUtils";
import { formatPrice } from "@/lib/priceUtils";

const ProductCard = ({ product, badge }) => {
  const cheapest  = getCheapestVariant(product);
  const basePrice = cheapest?.price ?? 0;
  const comparePrice = cheapest?.comparePrice ?? 0;

  const activeCoupons = (product.activeCoupons || []).filter(isCouponActive);
  const { finalPrice, strikePrice, badge: priceBadge } = calcPriceInfo(basePrice, comparePrice, activeCoupons);

  const reviewCount = product.reviewCount ?? 0;
  const avgRating   = product.avgRating   ?? 0;

  // Kiểm tra tất cả variant đều hết hàng
  const isOutOfStock = Array.isArray(product.variants) && product.variants.length > 0
    && product.variants.every((v) => (v.stock ?? 0) === 0);

  // Badge "Hết hàng" override tất cả badge khác
  const outOfStockBadge = isOutOfStock
    ? { label: "Hết hàng", bg: "#fee2e2", color: "#b91c1c" }
    : null;

  // Ưu tiên: hết hàng → badge ngoài (TOP/SALE...) → priceBadge (coupon đỏ hoặc tiết kiệm tím)
  // KHÔNG nhận badge "MỚI" từ ngoài
  const externalBadge = badge?.label === "MỚI" ? null : badge;
  const activeBadge   = outOfStockBadge || externalBadge || priceBadge;

  return (
    <Link
      to={`/products/${product.slug}`}
      className="group flex flex-col h-full bg-white rounded-[8px] border border-slate-100 hover:translate-y-[-1px] hover:shadow-[2px_2px_2px_rgba(100,116,139,0.3)] transition-all duration-300 overflow-hidden relative"
    >
      {/* Badge góc trên trái */}
      {activeBadge && (
        <span
          className="absolute top-3 left-2 z-10 px-2.5 py-1 rounded-[8px] text-[11px] font-bold tracking-wide leading-tight max-w-[calc(100%-16px)] truncate"
          style={{ background: activeBadge.bg, color: activeBadge.color }}
        >
          {activeBadge.label}
        </span>
      )}

      {/* Image */}
      <div className="relative bg-slate-50 overflow-hidden flex justify-center items-center" style={{ aspectRatio: "1/1" }}>
        <img
          src={product.thumbnail || "/placeholder.png"}
          alt={product.name}
          className="w-[95%] h-[95%] object-contain transition-transform duration-500 group-hover:scale-102"
          onError={(e) => { e.target.src = "/placeholder.png"; }}
        />

      </div>

      {/* Info */}
      <div className="flex flex-col gap-2 px-3 py-4 flex-1">
        {product.brand?.name && (
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 leading-none">
            {product.brand.name}
          </p>
        )}

        <h3 className="mt-0.5 text-[17px] font-bold text-slate-900 leading-snug letter-spacing line-clamp-2 group-hover:text-violet-700 transition-colors">
          {product.name}{cheapest?.storage ? ` ${cheapest.storage}` : ""}{product.originType === "chinh_hang_vna" ? " | Chính hãng VNA" : ""}
        </h3>

        <div className="mt-auto pt-1.5 flex flex-col gap-0.5">
          <span className="text-[17px] font-bold text-red-600">
            {formatPrice(finalPrice)}
          </span>

          {strikePrice && (
            <span className="text-[13px] text-slate-400 line-through leading-none">
              {formatPrice(strikePrice)}
            </span>
          )}

          <div className="flex items-center gap-1 mt-2">
            <Star size={11} className="fill-amber-400 text-amber-400 flex-shrink-0" />
            <span className="text-[12px] font-bold text-slate-700">
              {avgRating > 0 ? avgRating.toFixed(1) : "0"}
            </span>
            {reviewCount > 0 && (
              <span className="text-[12px] text-slate-400">({reviewCount})</span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
};

export default ProductCard;