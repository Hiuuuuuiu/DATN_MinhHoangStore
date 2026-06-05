import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useSearchParams, Link } from "react-router";
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from "lucide-react";
import Navbar from "@/components/home/Navbar";
import SearchModal from "@/components/home/SearchModal";
import CartModal from "@/components/home/CartModal";
import GuestCartDrawer from "@/components/home/GuestCartDrawer";
import Footer from "@/components/home/Footer";
import ProductCard from "@/components/home/ProductCard";
import { productService } from "@/services/productService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useCartStore } from "@/stores/useCartStore";
import api from "@/lib/axios";

const LIMIT = 20;
const MAX_PRICE = 200_000_000;

const formatPrice = (price) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(price);

// ── PriceRangeSlider ──────────────────────────────────────────────────────────
function PriceRangeSlider({ min, max, onCommit }) {
  const trackRef = useRef(null);
  const [dragging, setDragging] = useState(null);
  const [localMin, setLocalMin] = useState(min);
  const [localMax, setLocalMax] = useState(max);

  useEffect(() => { setLocalMin(min); }, [min]);
  useEffect(() => { setLocalMax(max); }, [max]);

  const clamp = (v) => Math.max(0, Math.min(MAX_PRICE, v));
  const getPerc = (v) => (v / MAX_PRICE) * 100;
  const snap = (v) => Math.round(v / 1_000_000) * 1_000_000;

  const startDrag = (which) => (e) => {
    e.preventDefault();
    setDragging(which);
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => {
      if (!trackRef.current) return;
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const rect = trackRef.current.getBoundingClientRect();
      const perc = Math.max(0, Math.min(1, (cx - rect.left) / rect.width));
      const val = clamp(snap(perc * MAX_PRICE));
      if (dragging === "min") setLocalMin(Math.min(val, localMax - 1_000_000));
      else setLocalMax(Math.max(val, localMin + 1_000_000));
    };
    const onUp = () => {
      setDragging(null);
      onCommit(localMin, localMax);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onUp);
    };
  }, [dragging, localMin, localMax, onCommit]);

  const lp = getPerc(localMin);
  const rp = getPerc(localMax);

  return (
    <div className="px-1 py-2 select-none">
      <div
        ref={trackRef}
        className="relative h-1.5 rounded-full cursor-pointer"
        style={{ background: "#e2e8f0" }}
      >
        <div
          className="absolute top-0 h-full rounded-full"
          style={{ left: `${lp}%`, width: `${rp - lp}%`, background: "#7c3aed" }}
        />
        <div
          className="absolute w-4 h-4 rounded-full border-2 border-violet-600 bg-white shadow cursor-grab active:cursor-grabbing z-10"
          style={{ left: `${lp}%`, top: "50%", transform: "translateX(-50%) translateY(-50%)" }}
          onMouseDown={startDrag("min")}
          onTouchStart={startDrag("min")}
        />
        <div
          className="absolute w-4 h-4 rounded-full border-2 border-violet-600 bg-white shadow cursor-grab active:cursor-grabbing z-10"
          style={{ left: `${rp}%`, top: "50%", transform: "translateX(-50%) translateY(-50%)" }}
          onMouseDown={startDrag("max")}
          onTouchStart={startDrag("max")}
        />
      </div>
      <div className="flex justify-between mt-3 text-xs font-semibold text-slate-500">
        <span>{localMin === 0 ? "0đ" : formatPrice(localMin)}</span>
        <span>{localMax >= MAX_PRICE ? "200tr+" : formatPrice(localMax)}</span>
      </div>
    </div>
  );
}

// ── FilterPanel ───────────────────────────────────────────────────────────────
function FilterPanel({ params, onUpdate, onBatchUpdate, onReset, total, loading }) {
  const inStock    = params.get("inStock") === "true";
  const sort       = params.get("sort") || "newest";
  const featured   = params.get("featured") === "true";
  const minPrice   = Number(params.get("minPrice") || 0);
  const maxPrice   = Number(params.get("maxPrice") || MAX_PRICE);
  const hasActive  = inStock || featured || sort !== "newest" || minPrice > 0 || maxPrice < MAX_PRICE;

  const SortBtn = ({ value, label }) => {
    const active = sort === value;
    return (
      <button
        onClick={() => onUpdate("sort", active && value !== "newest" ? "newest" : value)}
        className="flex-1 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer"
        style={{
          background: active ? "#7c3aed" : "#f8fafc",
          color: active ? "#fff" : "#475569",
          border: active ? "none" : "1px solid #e2e8f0",
        }}
      >
        {label}
      </button>
    );
  };

  return (
    <aside className="w-64 flex-shrink-0">
      <div className="sticky top-32 bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={14} className="text-slate-500" />
            <span className="font-bold text-slate-800 text-sm">Lọc</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 font-medium">
              {loading ? "..." : `${total.toLocaleString("vi-VN")} SP`}
            </span>
            {hasActive && (
              <button
                onClick={onReset}
                className="flex items-center gap-1 text-[11px] text-violet-600 font-semibold hover:text-violet-800 cursor-pointer"
              >
                <X size={11} /> Xóa
              </button>
            )}
          </div>
        </div>

        {/* Featured toggle */}
        <div className="px-5 py-4 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">⭐ Nổi bật</span>
            <button
              onClick={() => onUpdate("featured", featured ? "" : "true")}
              className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 cursor-pointer"
              style={{ background: featured ? "#f59e0b" : "#e2e8f0" }}
            >
              <span
                className="inline-block h-4 w-4 rounded-full bg-white shadow transition-transform duration-200"
                style={{ transform: featured ? "translateX(22px)" : "translateX(4px)" }}
              />
            </button>
          </div>
          {featured && (
            <p className="text-[11px] text-amber-500 font-medium mt-1.5">Chỉ hiện sản phẩm nổi bật</p>
          )}
        </div>

        {/* In-stock toggle */}
        <div className="px-5 py-4 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">Còn hàng</span>
            <button
              onClick={() => onUpdate("inStock", inStock ? "" : "true")}
              className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 cursor-pointer"
              style={{ background: inStock ? "#7c3aed" : "#e2e8f0" }}
            >
              <span
                className="inline-block h-4 w-4 rounded-full bg-white shadow transition-transform duration-200"
                style={{ transform: inStock ? "translateX(22px)" : "translateX(4px)" }}
              />
            </button>
          </div>
          {inStock && (
            <p className="text-[11px] text-violet-500 font-medium mt-1.5">Chỉ hiện sản phẩm còn hàng</p>
          )}
        </div>

        {/* Time sort */}
        <div className="px-5 py-4 border-b border-slate-100">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3">Thời gian</p>
          <div className="flex gap-2">
            <SortBtn value="newest" label="Mới nhất" />
            <SortBtn value="oldest" label="Cũ nhất" />
          </div>
        </div>

        {/* Price sort */}
        <div className="px-5 py-4 border-b border-slate-100">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3">Giá</p>
          <div className="flex gap-2">
            <SortBtn value="price_asc"  label="Thấp → Cao" />
            <SortBtn value="price_desc" label="Cao → Thấp" />
          </div>
        </div>

        {/* Price range slider */}
        <div className="px-5 py-4">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3">Khoảng giá</p>
          <PriceRangeSlider min={minPrice} max={maxPrice} onCommit={onBatchUpdate} />
        </div>
      </div>
    </aside>
  );
}

function SkeletonCard() {
  return <div className="rounded-xl bg-slate-100 animate-pulse" style={{ height: 280 }} />;
}

// ── BrandPage ─────────────────────────────────────────────────────────────────
export default function BrandPage() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const { accessToken } = useAuthStore();
  const { cartOpen, openCart, closeCart } = useCartStore();

  const [searchOpen,   setSearchOpen]   = useState(false);
  const [bannerHeight, setBannerHeight] = useState(0);

  const isLoggedIn = !!accessToken;

  const [brand,       setBrand]       = useState(null);
  const [brandLoading,setBrandLoading]= useState(true);
  const [products,    setProducts]    = useState([]);
  const [total,       setTotal]       = useState(0);
  const [totalPages,  setTotalPages]  = useState(1);
  const [prodLoading, setProdLoading] = useState(true);

  const page     = Number(searchParams.get("page") || 1);
  const sort     = searchParams.get("sort")    || "newest";
  const inStock  = searchParams.get("inStock") === "true";
  const featured = searchParams.get("featured") === "true";
  const minPrice = Number(searchParams.get("minPrice") || 0);
  const maxPrice = Number(searchParams.get("maxPrice") || MAX_PRICE);

  // Reset khi đổi brand
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    setBannerHeight(0);
    setSearchParams(new URLSearchParams({ page: "1" }));
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch brand
  useEffect(() => {
    setBrandLoading(true);
    api.get(`/brands/slug/${slug}`)
      .then((r) => setBrand(r.data))
      .catch(() => setBrand(null))
      .finally(() => setBrandLoading(false));
  }, [slug]);

  // Fetch products
  useEffect(() => {
    setProdLoading(true);
    const params = { brand: slug, page, limit: LIMIT };
    // Nếu bật featured → dùng endpoint featured (sort by featuredScore), bỏ qua sort thông thường
    if (featured) {
      params.featured = "true";
    } else {
      params.sort = sort;
    }
    if (inStock)              params.inStock  = "true";
    if (minPrice > 0)         params.minPrice = minPrice;
    if (maxPrice < MAX_PRICE) params.maxPrice = maxPrice;
    productService.getAll(params)
      .then((d) => {
        setProducts(d.products || []);
        setTotal(d.total || 0);
        setTotalPages(d.totalPages || 1);
      })
      .catch(() => setProducts([]))
      .finally(() => setProdLoading(false));
  }, [slug, sort, page, inStock, featured, minPrice, maxPrice]);

  const updateParam = useCallback((key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value && value !== 0) next.delete(key);
    else next.set(key, String(value));
    if (key !== "page") next.set("page", "1");
    setSearchParams(next);
  }, [searchParams, setSearchParams]);

  const batchUpdatePrice = useCallback((newMin, newMax) => {
    const next = new URLSearchParams(searchParams);
    if (newMin > 0)           next.set("minPrice", String(newMin));
    else                      next.delete("minPrice");
    if (newMax < MAX_PRICE)   next.set("maxPrice", String(newMax));
    else                      next.delete("maxPrice");
    next.set("page", "1");
    setSearchParams(next);
  }, [searchParams, setSearchParams]);

  const resetFilters = () => setSearchParams(new URLSearchParams({ page: "1" }));

  return (
    <div className="min-h-screen bg-[#f8f9fb]">
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      {isLoggedIn
        ? <CartModal open={cartOpen} onClose={closeCart} />
        : <GuestCartDrawer open={cartOpen} onClose={closeCart} />
      }
      <Navbar
        initializing={false}
        heroBannerHeight={bannerHeight}
        onSearchOpen={() => setSearchOpen(true)}
        onCartOpen={openCart}
      />

      {/* ── Brand Hero ────────────────────────────────────────────────── */}
      <div>
        {brandLoading ? (
          <div className="w-full bg-slate-200 animate-pulse" style={{ height: 700 }} />
        ) : brand ? (
          <div
            ref={(el) => { if (el) setBannerHeight(el.offsetHeight); }}
            className="relative w-full overflow-hidden"
            style={{ minHeight: 700 }}
          >
            {/* Background */}
            {brand.thumbnailUrl ? (
              <img
                src={brand.thumbnailUrl}
                alt={brand.name}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-violet-900" />
            )}
            {/* Overlay */}
            <div
              className="absolute inset-0"
              style={{ background: "linear-gradient(135deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.3) 60%, rgba(0,0,0,0.1) 100%)" }}
            />
            {/* Dark box — giống Phong Cách Xanh */}
            <div className="absolute inset-0 z-10 flex items-center px-[10%]">
              <div className="flex flex-col gap-4 items-start max-w-xl w-full">
                <div className="bg-black/60 backdrop-blur-sm border border-white/10 rounded-2xl p-6 w-full flex flex-col gap-3">
                  {brand.logoUrl && (
                    <div className="w-16 h-16 rounded-[8px] bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center p-2 shadow-xl">
                      <img src={brand.logoUrl} alt={brand.name} className="w-full h-full object-contain" />
                    </div>
                  )}
                  <h1 className="text-3xl font-black text-white leading-tight">{brand.name}</h1>
                  {brand.description && (
                    <p className="text-white/80 text-sm leading-relaxed">{brand.description}</p>
                  )}
                  <p className="text-white/45 text-xs font-semibold">
                    {prodLoading ? "Đang tải..." : `${total.toLocaleString("vi-VN")} sản phẩm`}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-slate-400">
            <p className="text-5xl">🔍</p>
            <p className="font-bold text-slate-600 text-lg">Không tìm thấy thương hiệu</p>
            <Link to="/" className="text-violet-600 text-sm hover:underline">Về trang chủ</Link>
          </div>
        )}
      </div>

      {/* ── Main content ──────────────────────────────────────────────── */}
      <main className="w-[80%] mx-auto px-4 py-10">
        <div className="flex gap-8 items-start">

          <FilterPanel
            params={searchParams}
            onUpdate={updateParam}
            onBatchUpdate={batchUpdatePrice}
            onReset={resetFilters}
            total={total}
            loading={prodLoading}
          />

          <div className="flex-1 min-w-0">
            {/* Active filter chips */}
            {(inStock || featured || minPrice > 0 || maxPrice < MAX_PRICE) && (
              <div className="flex flex-wrap gap-2 mb-5">
                {featured && (
                  <span className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">
                    ⭐ Nổi bật
                    
                  </span>
                )}
                {inStock && (
                  <span className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-violet-100 text-violet-700">
                    Còn hàng
                    
                  </span>
                )}
                {(minPrice > 0 || maxPrice < MAX_PRICE) && (
                  <span className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-violet-100 text-violet-700">
                    {minPrice > 0 ? formatPrice(minPrice) : "0đ"} – {maxPrice < MAX_PRICE ? formatPrice(maxPrice) : "200tr+"}
                    
                  </span>
                )}
              </div>
            )}

            {/* Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {prodLoading
                ? Array.from({ length: LIMIT }).map((_, i) => <SkeletonCard key={i} />)
                : products.length === 0
                  ? (
                    <div className="col-span-full flex flex-col items-center justify-center py-24 text-slate-400">
                      <p className="text-5xl mb-4">📦</p>
                      <p className="font-bold text-slate-600 text-lg">Không có sản phẩm</p>
                      <p className="text-sm mt-1">Thử thay đổi bộ lọc để xem thêm</p>
                      <button
                        onClick={resetFilters}
                        className="mt-4 px-5 py-2 rounded-lg bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700 transition-colors cursor-pointer"
                      >
                        Xóa bộ lọc
                      </button>
                    </div>
                  )
                  : products.map((p) => <ProductCard key={p._id} product={p} />)
              }
            </div>

            {/* Pagination */}
            {!prodLoading && totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-10">
                <button
                  disabled={page <= 1}
                  onClick={() => updateParam("page", String(page - 1))}
                  className="w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                  <ChevronLeft size={16} />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2)
                  .reduce((acc, p, idx, arr) => {
                    if (idx > 0 && p - arr[idx - 1] > 1) acc.push("...");
                    acc.push(p);
                    return acc;
                  }, [])
                  .map((item, idx) =>
                    item === "..." ? (
                      <span key={`e-${idx}`} className="text-slate-400 px-1 text-sm">…</span>
                    ) : (
                      <button
                        key={item}
                        onClick={() => updateParam("page", String(item))}
                        className="w-9 h-9 rounded-full text-sm font-semibold transition-all cursor-pointer"
                        style={{
                          background: item === page ? "#7c3aed" : "transparent",
                          color:      item === page ? "#fff"    : "#475569",
                          border:     item === page ? "none"    : "1px solid #e2e8f0",
                        }}
                      >
                        {item}
                      </button>
                    )
                  )
                }

                <button
                  disabled={page >= totalPages}
                  onClick={() => updateParam("page", String(page + 1))}
                  className="w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}