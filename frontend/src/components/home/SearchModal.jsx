import { useState, useEffect, useRef } from "react";
import { Search, X, Tag, Star } from "lucide-react";
import { Link } from "react-router";
import { getCheapestVariant, isCouponActive, calcPriceInfo } from "@/lib/couponUtils";
import { useDebounce } from "@/hooks/useDebounce";

// ─── Meilisearch config ────────────────────────────────────────────────────────
// Gọi qua backend API thay vì trực tiếp localhost:7700
// để tránh CORS / Private Network Access block khi dùng ngrok hoặc domain ngoài.
const MEILI_INDEX = import.meta.env.VITE_MEILISEARCH_INDEX || "products";

async function meiliSearch(query) {
  if (!query.trim()) return { hits: [] };
  const res = await fetch(`/api/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ q: query, limit: 12 }),
  });
  if (!res.ok) throw new Error("Search error");
  return res.json();
}

const formatPrice = (price) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(price);

// ─── SearchModal ──────────────────────────────────────────────────────────────
const SearchModal = ({ open, onClose }) => {
  const [query, setQuery]       = useState("");
  const [results, setResults]   = useState([]);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState(null);
  const inputRef                = useRef(null);
  const debounced               = useDebounce(query, 280);

  // focus input when open
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
      setQuery("");
      setResults([]);
      setError(null);
    }
  }, [open]);

  // search when debounced query changes
  useEffect(() => {
    if (!debounced.trim()) { setResults([]); setError(null); return; }
    setLoading(true);
    meiliSearch(debounced)
      .then((data) => { setResults(data.hits || []); setError(null); })
      .catch(() => setError("Không thể kết nối tìm kiếm. Vui lòng thử lại."))
      .finally(() => setLoading(false));
  }, [debounced]);

  // close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      {/* Overlay - chỉ che 60% bên trái, bên phải là modal */}
      <div
        className="fixed inset-0 z-[60]"
        style={{ background: "rgba(0,0,0,0.35)", backdropFilter: "blur(2px)" }}
        onClick={onClose}
      />

      {/* Modal panel – khớp giao diện với CartModal */}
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
          className="flex items-center gap-3 px-5 py-4 border-b border-slate-100"
          style={{ flexShrink: 0 }}
        >
          <Search size={18} className="text-slate-400 flex-shrink-0" />
          <input
            ref={inputRef}
            className="flex-1 text-base font-medium text-slate-800 outline-none placeholder:text-slate-400 bg-transparent"
            placeholder="Tìm kiếm sản phẩm của bạn..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              onClick={() => { setQuery(""); setResults([]); inputRef.current?.focus(); }}
              className="text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
          <button
            onClick={onClose}
            className="ml-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
            title="Đóng"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {/* Loading */}
          {loading && (
            <div className="flex flex-col gap-2 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex gap-3 p-3 rounded-xl animate-pulse">
                  <div className="w-14 h-14 rounded-lg bg-slate-100 flex-shrink-0" />
                  <div className="flex-1 flex flex-col gap-2 justify-center">
                    <div className="h-3.5 bg-slate-100 rounded w-4/5" />
                    <div className="h-3 bg-slate-100 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Error */}
          {!loading && error && (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mb-3">
                <X size={20} className="text-red-400" />
              </div>
              <p className="text-base text-slate-500">{error}</p>
            </div>
          )}

          {/* Empty query state */}
          {!loading && !error && !query.trim() && (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
              <div className="w-14 h-14 rounded-full bg-violet-50 flex items-center justify-center mb-4">
                <Search size={22} className="text-violet-400" />
              </div>
              <p className="text-base font-semibold text-slate-700 mb-1">Tìm kiếm sản phẩm</p>
              <p className="text-xs text-slate-400">Gõ tên sản phẩm, thương hiệu để bắt đầu tìm kiếm</p>
            </div>
          )}

          {/* No results */}
          {!loading && !error && query.trim() && results.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
              <div className="w-14 h-14 rounded-full bg-slate-50 flex items-center justify-center mb-4">
                <Search size={22} className="text-slate-300" />
              </div>
              <p className="text-base font-semibold text-slate-700 mb-1">Không tìm thấy kết quả</p>
              <p className="text-xs text-slate-400">Thử tìm với từ khóa khác</p>
            </div>
          )}

          {/* Results */}
          {!loading && !error && results.length > 0 && (
            <div className="p-3">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-2 mb-2">
                {results.length} kết quả
              </p>
              <div className="flex flex-col gap-1">
                {results.map((product) => (
                  <SearchResultItem key={product._id} product={product} onClose={onClose} />
                ))}
              </div>
            </div>
          )}
        </div>

      </div>
    </>
  );
};

function SearchResultItem({ product, onClose }) {
  // Guard: Meilisearch có thể trả về document thiếu field
  if (!product || !product.slug) return null;

  // Tính giá giống hệt ProductCard, CartModal và trang chi tiết
  let finalPrice = 0, strikePrice = null, badge = null, activeCoupons = [];
  try {
    const cheapest     = getCheapestVariant(product);
    const basePrice    = cheapest?.price    ?? 0;
    const comparePrice = cheapest?.comparePrice ?? 0;

    // activeCoupons từ Meilisearch có thể thiếu field isActive/startDate/expiresAt
    // → filter bằng isCouponActive (kiểm tra đầy đủ status)
    activeCoupons = (product.activeCoupons || []).filter(isCouponActive);

    ({ finalPrice, strikePrice, badge } = calcPriceInfo(basePrice, comparePrice, activeCoupons));
  } catch (_) {
    // nếu tính giá lỗi → hiện 0đ, không crash toàn bộ list
  }

  const hasCoupon = activeCoupons.length > 0;

  return (
    <Link
      to={`/products/${product.slug}`}
      onClick={onClose}
      className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-50 transition-colors group cursor-pointer"
    >
      {/* Thumbnail */}
      <div
        className="w-14 h-14 rounded-lg overflow-hidden bg-slate-100 flex-shrink-0"
        style={{ border: "1px solid rgba(0,0,0,0.06)" }}
      >
        <img
          src={product.thumbnail || "/placeholder.png"}
          alt={product.name || "Sản phẩm"}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          onError={(e) => { e.target.src = "/placeholder.png"; }}
        />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        {product.brand?.name && (
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
            {product.brand.name}
          </p>
        )}
        <p className="text-base font-semibold text-slate-800 line-clamp-2 leading-snug group-hover:text-violet-700 transition-colors">
          {product.name || "Sản phẩm"}
        </p>

        {/* Rating */}
        {product.reviewCount > 0 && (
          <div className="flex items-center gap-1 mt-0.5">
            <Star size={10} className="fill-amber-400 text-amber-400" />
            <span className="text-[10px] font-medium text-slate-500">
              {typeof product.avgRating === "number" ? product.avgRating.toFixed(1) : "?"} ({product.reviewCount})
            </span>
          </div>
        )}
      </div>

      {/* Price */}
      <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
        {badge && (
          <span className="text-[10px] font-bold text-white px-1.5 py-0.5 rounded-full"
            style={{ background: badge.bg }}>
            {badge.label}
          </span>
        )}
        <span className="text-base font-black text-slate-900">{formatPrice(finalPrice)}</span>
        {strikePrice != null && strikePrice > finalPrice && (
          <span className="text-[10px] text-slate-400 line-through">{formatPrice(strikePrice)}</span>
        )}
        {hasCoupon && activeCoupons[0]?.code && (
          <span className="flex items-center gap-0.5 text-[9px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-full">
            <Tag size={8} /> {activeCoupons[0].code}
          </span>
        )}
      </div>
    </Link>
  );
}

export default SearchModal;