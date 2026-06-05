/**
 * VariantPicker
 * - Storage: pill/card với label text (256GB, 512GB, 1TB, 2TB) — giống hình mẫu
 * - Color: card với ảnh variant thumbnail + tên màu — giống hình mẫu
 * - Tái sử dụng calcPriceInfo từ couponUtils
 */
import { isCouponActive, calcFinalPrice, calcPriceInfo } from "@/lib/couponUtils";

const formatPrice = (p) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(p);

const VariantPicker = ({ variants = [], selectedVariant, onSelect, activeCoupons = [] }) => {
  if (!variants.length) return null;

  const realActiveCoupons = activeCoupons.filter(isCouponActive);
  const hasCoupon = realActiveCoupons.length > 0;

  const basePrice    = selectedVariant?.price ?? 0;
  const comparePrice = selectedVariant?.comparePrice ?? 0;

  const { finalPrice, strikePrice, badge } = calcPriceInfo(basePrice, comparePrice, realActiveCoupons);

  // Tập hợp storage unique (theo thứ tự xuất hiện)
  const allStorages = [...new Set(variants.map((v) => v.storage))];

  // Tập hợp màu unique — lấy variant đầu tiên của mỗi màu để lấy ảnh
  const colorMap = new Map();
  variants.forEach((v) => { if (!colorMap.has(v.color)) colorMap.set(v.color, v); });
  const colors = [...colorMap.values()];

  // Storage options theo màu hiện tại
  const storageOptionsForColor = selectedVariant
    ? variants.filter((v) => v.color === selectedVariant.color)
    : [];
  const availableStoragesForColor = new Set(storageOptionsForColor.map((v) => v.storage));

  const handleColorClick = (color) => {
    // Giữ lại storage nếu màu mới cũng có, không thì lấy storage đầu tiên
    const sameStorage = variants.find(
      (v) => v.color === color && v.storage === selectedVariant?.storage
    );
    const fallback = variants.find((v) => v.color === color);
    onSelect(sameStorage || fallback);
  };

  const handleStorageClick = (storage) => {
    const found = variants.find(
      (v) => v.color === selectedVariant?.color && v.storage === storage
    );
    if (found) onSelect(found);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* ── Giá ─────────────────────────────────────────────────────── */}
      {selectedVariant && (
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline gap-3 flex-wrap">
            <span className="text-2xl font-black text-red-600">
              {formatPrice(finalPrice)}
            </span>
            {strikePrice && (
              <span className="text-base text-slate-400 line-through">
                {formatPrice(strikePrice)}
              </span>
            )}
            {badge && (
              <span
                className="text-xs font-bold px-3 py-1.5 rounded-full"
                style={{ background: badge.bg, color: badge.color }}
              >
                {badge.label}
              </span>
            )}
          </div>
          <div className="h-px bg-slate-200 mt-2" />
        </div>
      )}

      {/* ── Phiên bản (Storage) ─────────────────────────────────────── */}
      {allStorages.length > 0 && (
        <div>
          <p className="text-sm font-semibold text-slate-700 mb-3">Phiên bản</p>
          <div className="flex flex-wrap gap-2">
            {allStorages.map((storage) => {
              const variantForStorage = storageOptionsForColor.find((v) => v.storage === storage);
              const isActive     = selectedVariant?.storage === storage;
              const isAvailable  = availableStoragesForColor.has(storage);
              const outOfStock   = variantForStorage ? variantForStorage.stock === 0 : false;
              const disabled     = !isAvailable || outOfStock;

              return (
                <button
                  key={storage}
                  onClick={() => !disabled && handleStorageClick(storage)}
                  disabled={disabled}
                  className="relative px-5 py-2 rounded-[8px] border-2 text-sm font-semibold transition-all duration-150 select-none"
                  style={{
                    borderColor: isActive ? "#dc2626" : "#e2e8f0",
                    background: "#fff",
                    color: disabled ? "#cbd5e1" : isActive ? "#dc2626" : "#334155",
                    cursor: disabled ? "not-allowed" : "pointer",
                  }}
                >
                  {storage}
                  {isActive && (
                    <span
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-600 flex items-center justify-center"
                      style={{ fontSize: 9, color: "#fff", lineHeight: 1 }}
                    >
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Màu sắc ─────────────────────────────────────────────────── */}
      <div>
        <p className="text-sm font-semibold text-slate-700 mb-3">Màu sắc</p>
        <div className="flex flex-wrap gap-2">
          {colors.map((v) => {
            const isActive = selectedVariant?.color === v.color;

            // Lấy variant của màu này + storage đang chọn (để hiện đúng giá theo dung lượng)
            // Fallback: variant đầu tiên của màu đó nếu storage không tồn tại với màu này
            const currentStorage = selectedVariant?.storage;
            const variantForPrice = currentStorage
              ? variants.find((x) => x.color === v.color && x.storage === currentStorage) || v
              : v;

            // Kiểm tra toàn bộ variants của màu này có còn hàng không
            const allVariantsOfColor = variants.filter((x) => x.color === v.color);
            const colorOutOfStock = allVariantsOfColor.length > 0 && allVariantsOfColor.every((x) => x.stock === 0);

            // Ảnh đầu tiên của variant màu này
            const variantImg = v.images?.[0] || null;

            // Final price theo đúng variant (màu + storage hiện tại)
            const displayPrice = hasCoupon
              ? calcFinalPrice(variantForPrice.price, realActiveCoupons)
              : variantForPrice.price;

            return (
              <button
                key={v.color}
                onClick={() => !colorOutOfStock && handleColorClick(v.color)}
                disabled={colorOutOfStock}
                className={`relative flex items-center gap-2.5 px-3 py-2 rounded-[8px] border-2 transition-all duration-150 select-none ${colorOutOfStock ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:border-slate-300"}`}
                style={{
                  borderColor: isActive ? "#dc2626" : "#e2e8f0",
                  background: "#fff",
                }}
              >
                {/* Ảnh variant hoặc color swatch fallback */}
                <span className="flex-shrink-0 w-9 h-9 rounded overflow-hidden bg-slate-100 flex items-center justify-center">
                  {variantImg ? (
                    <img
                      src={variantImg}
                      alt={v.color}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.replaceWith(
                          Object.assign(document.createElement("span"), {
                            className: "w-full h-full block",
                            style: `background:${v.colorHex || "#888"}`,
                          })
                        );
                      }}
                    />
                  ) : (
                    <span
                      className="w-full h-full block"
                      style={{ background: v.colorHex || "#888" }}
                    />
                  )}
                </span>

                {/* Tên màu + giá (sau coupon nếu có) */}
                <span className="flex flex-col items-start leading-tight">
                  <span
                    className="text-sm font-semibold"
                    style={{ color: colorOutOfStock ? "#cbd5e1" : isActive ? "#dc2626" : "#334155" }}
                  >
                    {v.color}
                  </span>
                  <span className="text-xs text-slate-400">
                    {formatPrice(displayPrice)}
                  </span>
                </span>

                {/* Check badge khi đang chọn */}
                {isActive && (
                  <span
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-600 flex items-center justify-center"
                    style={{ fontSize: 9, color: "#fff", lineHeight: 1 }}
                  >
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Tồn kho ─────────────────────────────────────────────────── */}
      {selectedVariant && (
        <p className="text-xs">
          {selectedVariant.stock > 0 ? (
            <span className="text-emerald-600 font-semibold">
              ● Còn hàng ({selectedVariant.stock})
            </span>
          ) : (
            <span className="text-red-500 font-semibold">● Hết hàng</span>
          )}
        </p>
      )}
    </div>
  );
};

export default VariantPicker;
