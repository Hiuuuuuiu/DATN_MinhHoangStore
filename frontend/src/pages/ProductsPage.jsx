import { useEffect, useState, useCallback, useRef } from "react";
import { useSearchParams } from "react-router";
import { ChevronLeft, ChevronRight, SlidersHorizontal, X, ChevronDown, ChevronUp } from "lucide-react";
import Navbar from "@/components/home/Navbar";
import SearchModal from "@/components/home/SearchModal";
import CartModal from "@/components/home/CartModal";
import GuestCartDrawer from "@/components/home/GuestCartDrawer";
import Footer from "@/components/home/Footer";
import ProductCard from "@/components/home/ProductCard";
import { productService } from "@/services/productService";
import { brandService } from "@/services/brandService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useCartStore } from "@/stores/useCartStore";

const LIMIT = 20;
const MAX_PRICE = 200_000_000;

const formatPrice = (price) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(price);

// PriceRangeSlider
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
  const startDrag = (which) => (e) => { e.preventDefault(); setDragging(which); };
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
    const onUp = () => { setDragging(null); onCommit(localMin, localMax); };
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
      <div ref={trackRef} className="relative h-1.5 rounded-full cursor-pointer" style={{ background: "#e2e8f0" }}>
        <div className="absolute top-0 h-full rounded-full" style={{ left: `${lp}%`, width: `${rp - lp}%`, background: "#7c3aed" }} />
        <div className="absolute w-4 h-4 rounded-full border-2 border-violet-600 bg-white shadow cursor-grab active:cursor-grabbing z-10"
          style={{ left: `${lp}%`, top: "50%", transform: "translateX(-50%) translateY(-50%)" }}
          onMouseDown={startDrag("min")} onTouchStart={startDrag("min")} />
        <div className="absolute w-4 h-4 rounded-full border-2 border-violet-600 bg-white shadow cursor-grab active:cursor-grabbing z-10"
          style={{ left: `${rp}%`, top: "50%", transform: "translateX(-50%) translateY(-50%)" }}
          onMouseDown={startDrag("max")} onTouchStart={startDrag("max")} />
      </div>
      <div className="flex justify-between mt-3 text-xs font-semibold text-slate-500">
        <span>{localMin === 0 ? "0đ" : formatPrice(localMin)}</span>
        <span>{localMax >= MAX_PRICE ? "200tr+" : formatPrice(localMax)}</span>
      </div>
    </div>
  );
}

// FilterPanel
function FilterPanel({ params, onUpdate, onBatchUpdate, onReset, total, loading, brands, selectedBrands, onToggleBrand, onSetSearchParams }) {
  const inStock  = params.get("inStock")  === "true";
  const featured = params.get("featured") === "true";
  const onSale   = params.get("onSale")   === "true";
  const sort     = params.get("sort") || "newest";
  const minPrice = Number(params.get("minPrice") || 0);
  const maxPrice = Number(params.get("maxPrice") || MAX_PRICE);
  const hasActive = inStock || featured || onSale || sort !== "newest" || minPrice > 0 || maxPrice < MAX_PRICE || selectedBrands.length > 0;
  const [brandOpen, setBrandOpen] = useState(false);

  const SortBtn = ({ value, label }) => {
    const active = sort === value;
    return (
      <button onClick={() => onUpdate("sort", active && value !== "newest" ? "newest" : value)}
        className="flex-1 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer"
        style={{ background: active ? "#7c3aed" : "#f8fafc", color: active ? "#fff" : "#475569", border: active ? "none" : "1px solid #e2e8f0" }}>
        {label}
      </button>
    );
  };

  const Toggle = ({ value, onChange, color = "#7c3aed" }) => (
    <button onClick={() => onChange(!value)}
      className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 flex-shrink-0 cursor-pointer"
      style={{ background: value ? color : "#e2e8f0" }}>
      <span className="inline-block h-4 w-4 rounded-full bg-white shadow transition-transform duration-200"
        style={{ transform: value ? "translateX(22px)" : "translateX(4px)" }} />
    </button>
  );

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
            <span className="text-[11px] text-slate-400 font-medium">{loading ? "..." : `${total.toLocaleString("vi-VN")} SP`}</span>
            {hasActive && (
              <button onClick={onReset} className="flex items-center gap-1 text-[11px] text-violet-600 font-semibold hover:text-violet-800 cursor-pointer">
                <X size={11} /> Xóa
              </button>
            )}
          </div>
        </div>

        {/* Thương hiệu — dropdown checkbox */}
        <div className="border-b border-slate-100">
          <button onClick={() => setBrandOpen((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50 transition-colors cursor-pointer">
            <span className="text-sm font-bold text-slate-700">
              Thương hiệu
              {selectedBrands.length > 0 && (
                <span className="ml-2 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-violet-600 text-white">
                  {selectedBrands.length}
                </span>
              )}
            </span>
            {brandOpen ? <ChevronUp size={14} className="text-slate-400" /> : <ChevronDown size={14} className="text-slate-400" />}
          </button>

          {brandOpen && (
            <div className="px-4 pb-4 flex flex-col gap-0.5 max-h-56 overflow-y-auto">
              {brands.map((b) => {
                const checked = selectedBrands.includes(b.slug);
                return (
                  <div key={b._id}
                    onClick={() => onToggleBrand(b.slug)}
                    className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg hover:bg-slate-50 transition-colors">
                    {/* Custom checkbox */}
                    <span className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border transition-all"
                      style={{ background: checked ? "#7c3aed" : "#fff", borderColor: checked ? "#7c3aed" : "#cbd5e1" }}>
                      {checked && (
                        <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                          <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      )}
                    </span>
                    {b.logoUrl && <img src={b.logoUrl} alt={b.name} className="w-4 h-4 object-contain rounded flex-shrink-0" />}
                    <span className="text-xs font-medium truncate" style={{ color: checked ? "#7c3aed" : "#475569" }}>
                      {b.name}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Nổi bật */}
        <div className="px-5 py-4 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">⭐ Nổi bật</span>
            <Toggle
              value={featured}
              onChange={(v) => {
                // mutual exclusive: bật nổi bật thì tắt khuyến mãi
                const next = new URLSearchParams(params);
                if (v) { next.set("featured", "true"); next.delete("onSale"); }
                else   { next.delete("featured"); }
                next.set("page", "1");
                onSetSearchParams(next);
              }}
              color="#f59e0b"
            />
          </div>
          {featured && <p className="text-[11px] text-amber-500 font-medium mt-1.5">Chỉ hiện sản phẩm nổi bật</p>}
        </div>

        {/* Khuyến mãi */}
        <div className="px-5 py-4 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">🏷️ Khuyến mãi</span>
            <Toggle
              value={onSale}
              onChange={(v) => {
                // mutual exclusive: bật khuyến mãi thì tắt nổi bật
                const next = new URLSearchParams(params);
                if (v) { next.set("onSale", "true"); next.delete("featured"); }
                else   { next.delete("onSale"); }
                next.set("page", "1");
                onSetSearchParams(next);
              }}
              color="#ef4444"
            />
          </div>
          {onSale && <p className="text-[11px] text-red-500 font-medium mt-1.5">Chỉ hiện sản phẩm đang giảm giá</p>}
        </div>

        {/* Còn hàng */}
        <div className="px-5 py-4 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">Còn hàng</span>
            <Toggle value={inStock} onChange={(v) => onUpdate("inStock", v ? "true" : "")} color="#7c3aed" />
          </div>
          {inStock && <p className="text-[11px] text-violet-500 font-medium mt-1.5">Chỉ hiện sản phẩm còn hàng</p>}
        </div>

        {/* Thời gian */}
        <div className="px-5 py-4 border-b border-slate-100">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3">Thời gian</p>
          <div className="flex gap-2">
            <SortBtn value="newest" label="Mới nhất" />
            <SortBtn value="oldest" label="Cũ nhất" />
          </div>
        </div>

        {/* Giá */}
        <div className="px-5 py-4 border-b border-slate-100">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3">Giá</p>
          <div className="flex gap-2">
            <SortBtn value="price_asc"  label="Thấp → Cao" />
            <SortBtn value="price_desc" label="Cao → Thấp" />
          </div>
        </div>

        {/* Khoảng giá */}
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

// ProductsPage
export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { accessToken } = useAuthStore();
  const { cartOpen, openCart, closeCart } = useCartStore();
  const [searchOpen, setSearchOpen]   = useState(false);
  const isLoggedIn = !!accessToken;
  const [brands, setBrands]           = useState([]);
  const [products, setProducts]       = useState([]);
  const [total, setTotal]             = useState(0);
  const [totalPages, setTotalPages]   = useState(1);
  const [prodLoading, setProdLoading] = useState(true);

  const page     = Number(searchParams.get("page") || 1);
  const sort     = searchParams.get("sort")     || "newest";
  const inStock  = searchParams.get("inStock")  === "true";
  const featured = searchParams.get("featured") === "true";
  const onSale   = searchParams.get("onSale")   === "true";
  const minPrice = Number(searchParams.get("minPrice") || 0);
  const maxPrice = Number(searchParams.get("maxPrice") || MAX_PRICE);
  const selectedBrands = searchParams.getAll("brand");

  useEffect(() => {
    brandService.getAll({ isActive: true, limit: 100 })
      .then((d) => setBrands(Array.isArray(d) ? d : d.brands || []))
      .catch(() => setBrands([]));
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [searchParams]);

  useEffect(() => {
    setProdLoading(true);
    const baseParams = { page, limit: LIMIT };
    if (featured)             baseParams.featured = "true";
    else                      baseParams.sort = sort;
    if (inStock)              baseParams.inStock  = "true";
    if (onSale)               baseParams.onSale   = "true";
    if (minPrice > 0)         baseParams.minPrice = minPrice;
    if (maxPrice < MAX_PRICE) baseParams.maxPrice = maxPrice;

    if (selectedBrands.length === 0) {
      productService.getAll(baseParams)
        .then((d) => {
          setProducts(d.products || []);
          setTotal(d.total || 0);
          setTotalPages(d.totalPages || 1);
        })
        .catch(() => setProducts([]))
        .finally(() => setProdLoading(false));
    } else if (selectedBrands.length === 1) {
      productService.getAll({ ...baseParams, brand: selectedBrands[0] })
        .then((d) => {
          setProducts(d.products || []);
          setTotal(d.total || 0);
          setTotalPages(d.totalPages || 1);
        })
        .catch(() => setProducts([]))
        .finally(() => setProdLoading(false));
    } else {
      Promise.all(
        selectedBrands.map((slug) =>
          productService.getAll({ ...baseParams, brand: slug, limit: 200, page: 1 })
            .then((d) => d.products || []).catch(() => [])
        )
      ).then((arrays) => {
        const seen = new Set();
        const merged = arrays.flat().filter((p) => {
          if (seen.has(p._id)) return false;
          seen.add(p._id);
          return true;
        });
        const totalMerged = merged.length;
        setProducts(merged.slice((page - 1) * LIMIT, page * LIMIT));
        setTotal(totalMerged);
        setTotalPages(Math.ceil(totalMerged / LIMIT) || 1);
      }).finally(() => setProdLoading(false));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sort, page, inStock, featured, onSale, JSON.stringify(selectedBrands), minPrice, maxPrice]);

  const updateParam = useCallback((key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value && value !== 0) next.delete(key);
    else next.set(key, String(value));
    if (key !== "page") next.set("page", "1");
    setSearchParams(next);
  }, [searchParams, setSearchParams]);

  const toggleBrand = useCallback((slug) => {
    const next = new URLSearchParams(searchParams);
    next.delete("brand");
    const current = searchParams.getAll("brand");
    const newList = current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug];
    newList.forEach((s) => next.append("brand", s));
    next.set("page", "1");
    setSearchParams(next);
  }, [searchParams, setSearchParams]);

  const batchUpdatePrice = useCallback((newMin, newMax) => {
    const next = new URLSearchParams(searchParams);
    if (newMin > 0)         next.set("minPrice", String(newMin));
    else                    next.delete("minPrice");
    if (newMax < MAX_PRICE) next.set("maxPrice", String(newMax));
    else                    next.delete("maxPrice");
    next.set("page", "1");
    setSearchParams(next);
  }, [searchParams, setSearchParams]);

  const resetFilters = () => setSearchParams(new URLSearchParams({ page: "1" }));
  const selectedBrandObjs = brands.filter((b) => selectedBrands.includes(b.slug));

  return (
    <div className="min-h-screen bg-[#f8f9fb]">
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      {isLoggedIn
        ? <CartModal open={cartOpen} onClose={closeCart} />
        : <GuestCartDrawer open={cartOpen} onClose={closeCart} />
      }
      <Navbar fixedTop initializing={false} onSearchOpen={() => setSearchOpen(true)} onCartOpen={openCart} />

      <main className="w-[80%] mx-auto px-4 pt-32 pb-10">
        <div className="flex gap-8 items-start">

          <FilterPanel
            params={searchParams}
            onUpdate={updateParam}
            onBatchUpdate={batchUpdatePrice}
            onReset={resetFilters}
            total={total}
            loading={prodLoading}
            brands={brands}
            selectedBrands={selectedBrands}
            onToggleBrand={toggleBrand}
            onSetSearchParams={setSearchParams}
          />

          <div className="flex-1 min-w-0">
            {/* Active chips */}
            {(featured || onSale || inStock || selectedBrands.length > 0 || minPrice > 0 || maxPrice < MAX_PRICE) && (
              <div className="flex flex-wrap gap-2 mb-5">
                {featured && (
                  <span className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">
                    ⭐ Nổi bật <button onClick={() => updateParam("featured", "")} className="cursor-pointer"><X size={11} /></button>
                  </span>
                )}
                {onSale && (
                  <span className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700">
                    🏷️ Khuyến mãi <button onClick={() => updateParam("onSale", "")} className="cursor-pointer"><X size={11} /></button>
                  </span>
                )}
                {selectedBrandObjs.map((b) => (
                  <span key={b._id} className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-violet-100 text-violet-700">
                    {b.name} <button onClick={() => toggleBrand(b.slug)} className="cursor-pointer"><X size={11} /></button>
                  </span>
                ))}
                {inStock && (
                  <span className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-violet-100 text-violet-700">
                    Còn hàng <button onClick={() => updateParam("inStock", "")} className="cursor-pointer"><X size={11} /></button>
                  </span>
                )}
                {(minPrice > 0 || maxPrice < MAX_PRICE) && (
                  <span className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-violet-100 text-violet-700">
                    {minPrice > 0 ? formatPrice(minPrice) : "0đ"} – {maxPrice < MAX_PRICE ? formatPrice(maxPrice) : "200tr+"}
                    <button onClick={() => batchUpdatePrice(0, MAX_PRICE)} className="cursor-pointer"><X size={11} /></button>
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
                      <button onClick={resetFilters} className="mt-4 px-5 py-2 rounded-lg bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700 transition-colors cursor-pointer">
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
                <button disabled={page <= 1} onClick={() => updateParam("page", String(page - 1))}
                  className="w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all">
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
                      <button key={item} onClick={() => updateParam("page", String(item))}
                        className="w-9 h-9 rounded-full text-sm font-semibold transition-all cursor-pointer"
                        style={{ background: item === page ? "#7c3aed" : "transparent", color: item === page ? "#fff" : "#475569", border: item === page ? "none" : "1px solid #e2e8f0" }}>
                        {item}
                      </button>
                    )
                  )
                }
                <button disabled={page >= totalPages} onClick={() => updateParam("page", String(page + 1))}
                  className="w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all">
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