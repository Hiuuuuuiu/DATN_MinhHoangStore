import { useEffect } from "react";
import { X, ShoppingCart, Trash2, ShoppingBag, Tag } from "lucide-react";
import { Link } from "react-router";
import { useCartStore } from "@/stores/useCartStore";
import { formatPrice } from "@/lib/priceUtils";
import { isCouponActive, calcPriceInfo } from "@/lib/couponUtils";
import QuantityInput from "@/components/ui/QuantityInput";

/**
 * GuestCartDrawer – giỏ hàng localStorage cho user chưa đăng nhập.
 * Dùng chung open/onClose với CartModal (được route từ page).
 * Giá hiển thị = finalPrice sau coupon (activeCoupons được lưu khi add vào giỏ).
 */
const GuestCartDrawer = ({ open, onClose }) => {
  const { guestItems, removeGuest, updateGuestQty } = useCartStore();

  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  // Tính total dựa trên finalPrice (đã áp coupon) của từng item
  const total = guestItems.reduce((s, item) => {
    const activeCoupons = (item.activeCoupons || []).filter(isCouponActive);
    const { finalPrice } = calcPriceInfo(item.price, item.comparePrice || 0, activeCoupons);
    return s + finalPrice * item.quantity;
  }, 0);
  const count = guestItems.reduce((s, i) => s + i.quantity, 0);

  return (
    <>
      <div
        className="fixed inset-0 z-[60]"
        style={{ background: "rgba(0,0,0,0.35)", backdropFilter: "blur(2px)" }}
        onClick={onClose}
      />
      <div
        className="fixed top-5 right-5 z-[61] px-2 py-3 flex flex-col rounded-[8px]"
        style={{
          width: "min(50%, 600px)",
          height: "95vh",
          background: "#fff",
          boxShadow: "-8px 0 48px rgba(0,0,0,0.15)",
          animation: "slideInRight 0.25s cubic-bezier(0.4,0,0.2,1)",
        }}
      >
        <style>{`
          @keyframes slideInRight {
            from { transform: translateX(100%); opacity: 0; }
            to   { transform: translateX(0);    opacity: 1; }
          }
          input[type=number]::-webkit-inner-spin-button,
          input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        `}</style>

        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100" style={{ flexShrink: 0 }}>
          <ShoppingCart size={18} className="text-slate-400 flex-shrink-0" />
          <span className="flex-1 text-[18px] font-semibold text-slate-800">
            Giỏ hàng
            {count > 0 && (
              <span className="ml-2 text-[11px] font-bold px-2 py-1 rounded-full text-white" style={{ background: "#7c3aed" }}>
                {count}
              </span>
            )}
          </span>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 transition-colors cursor-pointer">
            <X size={20} />
          </button>
        </div>

        {/* Free-shipping progress bar – tái sử dụng từ CartModal */}
        {guestItems.length > 0 && (
          <div className="px-5 pt-2 pb-1" style={{ flexShrink: 0 }}>
            <div className="h-1 rounded-full" style={{ background: "rgba(124,58,237,0.12)" }}>
              <div className="h-1 rounded-full transition-all duration-500" style={{ width: "100%", background: "#7c3aed" }} />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {guestItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
              <div className="w-14 h-14 rounded-full bg-slate-50 flex items-center justify-center mb-4">
                <ShoppingBag size={22} className="text-slate-300" />
              </div>
              <p className="text-base font-semibold text-slate-700 mb-1">Giỏ hàng trống</p>
              <p className="text-base text-slate-400 mb-4">Thêm sản phẩm để tiếp tục mua sắm</p>
              <Link
                to="/signin"
                onClick={onClose}
                className="px-5 py-2.5 rounded-lg text-base font-bold text-white transition-all duration-200 hover:-translate-y-px hover:shadow-lg active:translate-y-0.5"
                style={{ background: "#7c3aed" }}
              >
                Đăng nhập
              </Link>
            </div>
          ) : (
            <div className="p-4 flex flex-col gap-3">
              {guestItems.map((item) => {
                const key = `${item.productId}-${item.variantId}`;
                const activeCoupons = (item.activeCoupons || []).filter(isCouponActive);
                const { finalPrice, strikePrice } = calcPriceInfo(
                  item.price,
                  item.comparePrice || 0,
                  activeCoupons
                );
                const hasCoupon = activeCoupons.length > 0;
                return (
                  <div key={key} className="flex gap-3 p-3 rounded-lg border border-slate-100 hover:border-slate-200 transition-colors">
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-slate-100 flex-shrink-0">
                      <img
                        src={item.thumbnail || "/placeholder.png"}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        onError={(e) => { e.target.src = "/placeholder.png"; }}
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <p className="text-base font-semibold text-slate-800 line-clamp-2 leading-snug">{item.name}{item.storage ? ` ${item.storage}` : ""}{item.originType === "chinh_hang_vna" ? " | Chính hãng VNA" : ""}</p>
                      {item.variantLabel && (
                        <p className="text-xs text-slate-400">{item.variantLabel}</p>
                      )}
                      {/* Coupon badge */}
                      {hasCoupon && (
                        <span className="flex items-center gap-0.5 text-[9px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-full w-fit">
                          <Tag size={8} /> {activeCoupons[0].code}
                        </span>
                      )}
                      <div className="flex items-center justify-between mt-auto">
                        <div className="flex flex-col gap-0.5">
                          <p className="text-base font-black text-red-600">{formatPrice(finalPrice)}</p>
                          {strikePrice && (
                            <span className="text-xs text-slate-400 line-through">{formatPrice(strikePrice)}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <QuantityInput
                            value={item.quantity}
                            max={item.stock > 0 ? item.stock : undefined}
                            onChange={(qty) => updateGuestQty(item.productId, item.variantId, qty)}
                            size="sm"
                          />
                          <button
                            onClick={() => removeGuest(item.productId, item.variantId)}
                            className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 hover:border-red-300 hover:text-red-500 transition-colors cursor-pointer ml-1"
                            title="Xóa"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        {guestItems.length > 0 && (
          <div className="px-5 py-4 border-t border-slate-100 flex flex-col gap-3" style={{ flexShrink: 0 }}>
            <div className="flex items-center justify-between">
              <p className="text-base font-bold text-slate-800">Tổng tạm tính</p>
              <p className="text-lg font-black text-slate-900">{formatPrice(total)}</p>
            </div>
            <div className="flex gap-2">
              <Link
                to="/signin?redirect=%2Fcheckout"
                onClick={onClose}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-[#7c3aed] border-2 border-[#7c3aed] rounded-lg text-base font-bold text-white transition-all duration-200 hover:text-[#7c3aed] hover:bg-white active:translate-y-0.5"
              >
                Thanh toán
              </Link>
            </div>
          </div>
        )}

      </div>
    </>
  );
};

export default GuestCartDrawer;