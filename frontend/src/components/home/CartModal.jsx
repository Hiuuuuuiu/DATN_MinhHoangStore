import { useState, useEffect, useCallback, useRef } from "react";
import { X, ShoppingCart, Trash2, ShoppingBag, Lock, Tag, AlertTriangle } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { cartService } from "@/services/cartService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useCartStore } from "@/stores/useCartStore";
import { formatPrice } from "@/lib/priceUtils";
import QuantityInput from "@/components/ui/QuantityInput";
import { toast } from "sonner";

// ── StockWarningToast — giống hệt ProductDetailPage ──────────────────────────
function StockWarningToast({ name, max, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      className="fixed bottom-6 left-1/2 z-[200] flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl border"
      style={{
        transform: "translateX(-50%)",
        background: "#fff7ed",
        borderColor: "#fed7aa",
        animation: "toastIn 0.28s cubic-bezier(0.34,1.56,0.64,1)",
        minWidth: 280,
      }}
    >
      <style>{`
        @keyframes toastIn {
          from { opacity: 0; transform: translateX(-50%) translateY(16px) scale(0.95); }
          to   { opacity: 1; transform: translateX(-50%) translateY(0)    scale(1);    }
        }
      `}</style>
      <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
        <AlertTriangle size={15} className="text-orange-500" />
      </div>
      <div>
        <p className="text-base font-bold text-orange-800">Vượt quá số lượng tồn kho</p>
        <p className="text-xs text-orange-600 mt-0.5">
          <span className="font-semibold">{name}</span> chỉ còn{" "}
          <span className="font-black">{max}</span> sản phẩm.
        </p>
      </div>
      <button
        onClick={onClose}
        className="ml-auto text-orange-400 hover:text-orange-600 transition-colors text-lg leading-none cursor-pointer"
      >
        ×
      </button>
    </div>
  );
}

// ─── CartModal ────────────────────────────────────────────────────────────────
const CartModal = ({ open, onClose }) => {
  const { accessToken } = useAuthStore();
  const isLoggedIn = !!accessToken;
  const navigate = useNavigate();

  const [cart, setCart]             = useState(null);
  const [loading, setLoading]       = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError]           = useState(null);
  const [updating, setUpdating]     = useState({});
  const [stockWarn, setStockWarn]   = useState(null);
  const debounceTimers = useRef({});

  const fetchCart = useCallback(async () => {
    if (!isLoggedIn || !open) return;
    setLoading(true);
    try {
      const data = await cartService.get();
      setCart(data);
      setError(null);
    } catch {
      setError("Không thể tải giỏ hàng. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, [isLoggedIn, open]);

  useEffect(() => {
    if (open) fetchCart();
  }, [open, fetchCart]);

  // close on Escape – reuse same pattern as SearchModal
  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  // Fetch stock mới nhất rồi mới navigate — tránh checkout khi hàng vừa hết
  const handleCheckout = async () => {
    setCheckingOut(true);
    try {
      const freshCart = await cartService.get();
      setCart(freshCart); // re-render ngay lập tức với stock mới nhất
      const outOfStock = (freshCart.items || []).filter((i) => i.maxStock === 0);
      if (outOfStock.length > 0) {
        // Hiện toast rõ ràng thay vì chỉ return im lặng
        const names = outOfStock.map((i) => i.name).join(", ");
        toast.error(`Sản phẩm vừa hết hàng: ${names}. Vui lòng xóa trước khi thanh toán.`, {
          duration: 5000,
        });
        return; // Không navigate — UI đã re-render với badge hết hàng
      }
      onClose();
      navigate("/checkout");
    } catch {
      // Nếu fetch thất bại thì vẫn cho qua — orderController sẽ chặn lần cuối
      onClose();
      navigate("/checkout");
    } finally {
      setCheckingOut(false);
    }
  };

  const updateQty = (productId, variantId, newQty, exceeded, itemName, maxStock) => {
    const key = `${productId}-${variantId}`;

    if (exceeded) {
      setStockWarn({ name: itemName, max: maxStock });
      return;
    }

    // Optimistic UI
    setCart((prev) => {
      if (!prev) return prev;
      if (newQty <= 0) {
        return { ...prev, items: prev.items.filter(
          (i) => !(String(i.productId) === String(productId) && String(i.variantId) === String(variantId))
        )};
      }
      return {
        ...prev,
        items: prev.items.map((i) =>
          String(i.productId) === String(productId) && String(i.variantId) === String(variantId)
            ? { ...i, quantity: newQty }
            : i
        ),
      };
    });

    setUpdating((prev) => ({ ...prev, [key]: true }));
    if (debounceTimers.current[key]) clearTimeout(debounceTimers.current[key]);

    debounceTimers.current[key] = setTimeout(async () => {
      try {
        if (newQty <= 0) await cartService.remove(productId, variantId);
        else             await cartService.update(productId, variantId, newQty);
        await fetchCart();
      } catch {
        await fetchCart();
      } finally {
        setUpdating((prev) => ({ ...prev, [key]: false }));
      }
    }, 150);
  };

  if (!open) return null;

  const items = cart?.items || [];
  // item.price = finalPrice đã tính coupon (từ backend getCart)
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const hasOutOfStock = items.some((item) => item.maxStock === 0);

  return (
    <>
      {/* Overlay – same style as SearchModal */}
      <div
        className="fixed inset-0 z-[60] cursor-pointer"
        style={{ background: "rgba(0,0,0,0.35)", backdropFilter: "blur(2px)" }}
        onClick={onClose}
      />

      {/* Panel – slide từ phải, full screen height like image */}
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
        `}</style>

        {/* Header */}
        <div
          className="flex items-center gap-3 px-6 py-4 border-b border-slate-100"
          style={{ flexShrink: 0 }}
        >
          <ShoppingCart size={18} className="text-slate-400 flex-shrink-0" />
          <span className="flex-1 text-[18px] font-semibold text-slate-800">
            Giỏ hàng
            {itemCount > 0 && (
              <span
                className="ml-2 text-[11px] font-bold px-2 py-1 rounded-full text-white"
                style={{ background: "#7c3aed" }}
              >
                {itemCount}
              </span>
            )}
          </span>
          <button
            onClick={onClose}
            className="ml-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
            title="Đóng"
          >
            <X size={20} />
          </button>
        </div>

        {/* Free-shipping progress bar */}
        {items.length > 0 && (
          <div className="px-5 pt-2 pb-1" style={{ flexShrink: 0 }}>
            <div
              className="h-1 rounded-full"
              style={{ background: "rgba(124,58,237,0.12)" }}
            >
              <div
                className="h-1 rounded-full transition-all duration-500"
                style={{ width: "100%", background: "#7c3aed" }}
              />
            </div>
          </div>
        )}

        {/* Stock warning toast — render outside scroll container for correct z-index */}
        {stockWarn && (
          <StockWarningToast
            name={stockWarn.name}
            max={stockWarn.max}
            onClose={() => setStockWarn(null)}
          />
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {/* Not logged in */}
          {!isLoggedIn && (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
              <div className="w-14 h-14 rounded-full bg-violet-50 flex items-center justify-center mb-4">
                <ShoppingCart size={22} className="text-violet-400" />
              </div>
              <p className="text-base font-semibold text-slate-700 mb-1">Đăng nhập để xem giỏ hàng</p>
              <p className="text-base text-slate-400 mb-4">Vui lòng đăng nhập để thêm sản phẩm vào giỏ</p>
              <Link
                to="/signin"
                onClick={onClose}
                className="px-5 py-2.5 rounded-lg text-base font-bold text-white transition-all duration-200 hover:text-[#7c3aed] hover:bg-white "
                style={{ background: "#7c3aed" }}
              >
                Đăng nhập
              </Link>
            </div>
          )}

          {/* Loading */}
          {isLoggedIn && loading && (
            <div className="flex flex-col gap-3 p-4">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="flex gap-3 p-3 rounded-xl animate-pulse">
                  <div className="w-16 h-16 rounded-lg bg-slate-100 flex-shrink-0" />
                  <div className="flex-1 flex flex-col gap-2 justify-center">
                    <div className="h-3.5 bg-slate-100 rounded w-4/5" />
                    <div className="h-3 bg-slate-100 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Error */}
          {isLoggedIn && !loading && error && (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mb-3">
                <X size={20} className="text-red-400" />
              </div>
              <p className="text-base text-slate-500">{error}</p>
              <button
                onClick={fetchCart}
                className="mt-3 text-base text-violet-600 hover:underline cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          )}

          {/* Empty cart */}
          {isLoggedIn && !loading && !error && items.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
              <div className="w-14 h-14 rounded-full bg-slate-50 flex items-center justify-center mb-4">
                <ShoppingBag size={22} className="text-slate-300" />
              </div>
              <p className="text-base font-semibold text-slate-700 mb-1">Giỏ hàng trống</p>
              <p className="text-base text-slate-400 mb-4">Hãy thêm sản phẩm vào giỏ để tiếp tục</p>
              <Link
                to="/products"
                onClick={onClose}
                className="px-5 py-2.5 rounded-lg text-base font-bold text-white transition-all duration-200 hover:-translate-y-px hover:shadow-lg active:translate-y-0.5"
                style={{ background: "#7c3aed" }}
              >
                Mua sắm ngay
              </Link>
            </div>
          )}

          {/* Cart items */}
          {isLoggedIn && !loading && !error && items.length > 0 && (
            <div className="p-4 flex flex-col gap-3">
              {items.map((item) => {
                const key = `${item.productId}-${item.variantId}`;
                const isUpdating = updating[key];
                return (
                  <CartItem
                    key={key}
                    item={item}
                    isUpdating={isUpdating}
                    onUpdateQty={updateQty}
                    onClose={onClose}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Footer – chỉ hiện khi có items */}
        {isLoggedIn && !loading && items.length > 0 && (
          <div
            className="px-5 py-4 border-t border-slate-100 flex flex-col gap-3"
            style={{ background: "#fff", flexShrink: 0 }}
          >
            {/* Out-of-stock warning banner */}
            {hasOutOfStock && (
              <div
                className="mx-5 mb-2 flex items-center gap-2 px-4 py-2.5 rounded-xl border"
                style={{ background: "#fef2f2", borderColor: "#fecaca" }}
              >
                <AlertTriangle size={14} className="text-red-500 flex-shrink-0" />
                <p className="text-xs font-semibold text-red-700">
                  Một số sản phẩm đã hết hàng. Vui lòng xóa chúng trước khi thanh toán.
                </p>
              </div>
            )}

            {/* Total */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-base font-bold text-slate-800">Tổng</p>
                <p className="text-xs text-slate-400">
                  Đã bao gồm thuế.{" "}
                  <span className="underline">Phí ship</span> sẽ được tính khi thanh toán
                </p>
              </div>
              <p className="text-lg font-black text-slate-900">{formatPrice(total)}</p>
            </div>

            {/* Buttons */}
            <div className="flex gap-2">
              <button
                onClick={handleCheckout}
                disabled={hasOutOfStock || checkingOut}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-base font-bold border-2 border-[#7c3aed] transition-all duration-200 ${
                  hasOutOfStock || checkingOut
                    ? "opacity-50 cursor-not-allowed bg-[#7c3aed] text-white"
                    : "bg-[#7c3aed] text-white hover:bg-white hover:text-[#7c3aed] active:translate-y-0.5 cursor-pointer"
                }`}
                title={hasOutOfStock ? "Xóa sản phẩm hết hàng trước khi thanh toán" : undefined}
              >
                {checkingOut
                  ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <Lock size={13} />
                }
                Thanh toán
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

// ─── CartItem ─────────────────────────────────────────────────────────────────
function CartItem({ item, isUpdating, onUpdateQty, onClose }) {
  const handleQtyChange = (newQty, exceeded) => {
    onUpdateQty(item.productId, item.variantId, newQty, exceeded, item.name, item.maxStock);
  };

  // item.price     = finalPrice (sau coupon) — từ backend
  // item.strikePrice = giá gạch chân — từ backend
  // item.activeCoupons = danh sách coupon đang áp — từ backend
  const hasCoupon    = item.activeCoupons?.length > 0;
  const isOutOfStock = item.maxStock === 0;

  return (
      <div className={`flex gap-3 p-3 rounded-xl border transition-colors ${isOutOfStock ? "border-red-200 bg-red-50" : "border-slate-100 hover:border-slate-200"}`}>
        {/* Thumbnail */}
        <Link to={`/products/${item.slug || ""}`} onClick={onClose} className="flex-shrink-0">
          <div className={`w-16 h-16 rounded-lg overflow-hidden bg-slate-100 relative ${isOutOfStock ? "opacity-50" : ""}`} style={{ border: "1px solid rgba(0,0,0,0.06)" }}>
            <img
              src={item.thumbnail || "/placeholder.png"}
              alt={item.name}
              className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
              onError={(e) => { e.target.src = "/placeholder.png"; }}
            />
            {isOutOfStock && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/60">
                <span className="text-[9px] font-black text-red-600 bg-red-100 px-1.5 py-0.5 rounded-full">Hết hàng</span>
              </div>
            )}
          </div>
        </Link>

        {/* Info */}
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <Link to={`/products/${item.slug || ""}`} onClick={onClose}>
            <p className="text-base font-semibold text-slate-800 line-clamp-2 leading-snug hover:text-violet-700 transition-colors">
              {item.name}{item.storage ? ` ${item.storage}` : ""}{item.originType === "chinh_hang_vna" ? " | Chính hãng VNA" : ""}
            </p>
          </Link>
          {item.variantLabel && (
            <p className="text-xs text-slate-400">{item.variantLabel}</p>
          )}

          {/* Out-of-stock badge */}
          {isOutOfStock && (
            <span className="flex items-center gap-0.5 text-[9px] font-bold text-red-700 bg-red-100 px-1.5 py-0.5 rounded-full w-fit">
              ✕ Hết hàng — vui lòng xóa
            </span>
          )}

          {/* Coupon badge */}
          {!isOutOfStock && hasCoupon && (
            <span className="flex items-center gap-0.5 text-[9px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-full w-fit">
              <Tag size={8} /> {item.activeCoupons[0].code}
            </span>
          )}

          {/* Price + qty controls */}
          <div className="flex items-center justify-between mt-auto">
            <div className="flex flex-col gap-0.5">
              <p className={`text-base font-black font-medium ${isOutOfStock ? "text-slate-400 line-through" : "text-red-600"}`}>
                {formatPrice(item.price)}
              </p>
              {item.strikePrice && !isOutOfStock && (
                <span className="text-xs text-slate-400 line-through">
                  {formatPrice(item.strikePrice)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {!isOutOfStock && (
                <QuantityInput
                  value={item.quantity}
                  max={item.maxStock}
                  isUpdating={isUpdating}
                  onChange={handleQtyChange}
                  size="sm"
                />
              )}
              <button
                onClick={() => onUpdateQty(item.productId, item.variantId, 0)}
                disabled={isUpdating}
                className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 hover:border-red-300 hover:text-red-500 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ml-1"
                title="Xóa"
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>
        </div>
      </div>
  );
}

export default CartModal;