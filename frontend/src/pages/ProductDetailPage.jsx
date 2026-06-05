import { useState, useEffect } from "react";
import { useParams, Link } from "react-router";
import { ShoppingCart, ChevronLeft, Shield, Truck, RotateCcw, AlertTriangle } from "lucide-react";

import Navbar from "@/components/home/Navbar";
import CartModal from "@/components/home/CartModal";
import GuestCartDrawer from "@/components/home/GuestCartDrawer";
import SearchModal from "@/components/home/SearchModal";
import ProductSection from "@/components/home/ProductSection";
import Footer from "@/components/home/Footer";
import ProductImageGallery from "@/components/product/ProductImageGallery";
import VariantPicker from "@/components/product/VariantPicker";
import ProductDescription from "@/components/product/ProductDescription";
import ProductReviews from "@/components/product/ProductReviews";
import QuantityInput from "@/components/ui/QuantityInput";

import { useAuthStore } from "@/stores/useAuthStore";
import { useCartStore } from "@/stores/useCartStore";
import { useProductDetail } from "@/hooks/useProductDetail";
import { isCouponActive, calcPriceInfo, getCheapestVariant } from "@/lib/couponUtils";

// ── StockWarningToast (local - giữ lại vì có text riêng cho product detail) ───
function StockWarningToast({ maxStock, onClose }) {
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
          to   { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); }
        }
      `}</style>
      <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
        <AlertTriangle size={15} className="text-orange-500" />
      </div>
      <div>
        <p className="text-base font-bold text-orange-800">Vượt quá số lượng tồn kho</p>
        <p className="text-xs text-orange-600 mt-0.5">
          Chỉ còn <span className="font-black">{maxStock}</span> sản phẩm.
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

// ── Page ──────────────────────────────────────────────────────────────────────
export default function ProductDetailPage() {
  const { slug } = useParams();
  const { accessToken, user, loading: authLoading, refresh, fetchMe } = useAuthStore();
  const { cartOpen, openCart, closeCart, addToCart } = useCartStore();
  const isLoggedIn = !!accessToken;

  const [initializing, setInitializing] = useState(true);
  const [searchOpen,   setSearchOpen]   = useState(false);
  const [qty,          setQty]          = useState(1);
  const [adding,       setAdding]       = useState(false);
  const [stockWarn,    setStockWarn]    = useState(false);

  const {
    product, loading, error,
    reviews, reviewTotal, reviewLoading, loadMoreReviews, reviewPage,
    related, relatedLoading,
  } = useProductDetail(slug);

  // Scroll về đầu trang mỗi khi slug thay đổi (quan trọng cho related products navigation)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [slug]);

  // Variant state – default to first variant
  const [selectedVariant, setSelectedVariant] = useState(null);
  useEffect(() => {
    if (product?.variants?.length) {
      setSelectedVariant(product.variants[0]);
      setQty(1);
    }
  }, [product]);

  // Auth init
  useEffect(() => {
    const init = async () => {
      if (!accessToken) { try { await refresh(); } catch (_) {} }
      if (accessToken && !user) await fetchMe();
      setInitializing(false);
    };
    init();
  }, []);

  // Ảnh hiện tại theo variant đang chọn
  const variantImages = selectedVariant?.images?.length
    ? selectedVariant.images
    : [];

  // Tất cả ảnh từ tất cả variants (để gallery hiển thị đủ)
  const allVariantImages = product
    ? (product.variants || []).flatMap((v) => v.images || [])
    : [];

  const handleQtyChange = (newQty, exceeded) => {
    setQty(newQty);
    if (exceeded) setStockWarn(true);
  };

  const handleAddToCart = async () => {
    if (!selectedVariant) return;
    setAdding(true);
    const activeCoupons = (product.activeCoupons || []).filter(isCouponActive);
    await addToCart(
      {
        productId:    product._id,
        variantId:    selectedVariant._id,
        name:         product.name,
        thumbnail:    product.thumbnail,
        variantLabel: `${selectedVariant.color} / ${selectedVariant.storage}`,
        color:        selectedVariant.color,
        storage:      selectedVariant.storage,
        originType:   product.originType,
        price:        selectedVariant.price,
        comparePrice: selectedVariant.comparePrice || 0,
        activeCoupons,
        stock:        selectedVariant.stock,
        quantity:     qty,
      },
      isLoggedIn
    );
    setAdding(false);
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-white">
      <Navbar
        initializing={initializing}
        heroBannerHeight={null}
        fixedTop
        onSearchOpen={() => setSearchOpen(true)}
        onCartOpen={openCart}
      />

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      {isLoggedIn
        ? <CartModal open={cartOpen} onClose={closeCart} />
        : <GuestCartDrawer open={cartOpen} onClose={closeCart} />
      }

      {/* Stock warning toast */}
      {stockWarn && selectedVariant && (
        <StockWarningToast
          maxStock={selectedVariant.stock}
          onClose={() => setStockWarn(false)}
        />
      )}

      {/* Padding cho navbar cố định */}
      <div style={{ paddingTop: 140 }}>

        {/* ── Loading skeleton ── */}
        {loading && <PageSkeleton />}

        {/* ── Error ── */}
        {!loading && error && (
          <div className="flex flex-col items-center justify-center py-32 text-slate-400">
            <p className="text-5xl mb-4">😕</p>
            <p className="text-lg font-semibold text-slate-600">Không tìm thấy sản phẩm</p>
            <Link to="/" className="mt-4 text-base text-violet-600 hover:underline">
              Về trang chủ
            </Link>
          </div>
        )}

        {/* ── Main product content ── */}
        {!loading && product && (
          <main className="w-[80%] mx-auto px-4 pb-16">
            {/* Breadcrumb */}
            <div className="flex items-center gap-1.5 py-4 text-xs text-slate-400">
              <Link to="/" className="hover:text-violet-600 transition-colors">Trang chủ</Link>
              <span>/</span>
              {product.brand && (
                <>
                  <Link
                    to={`/brands/${product.brand.slug}`}
                    className="hover:text-violet-600 transition-colors"
                  >
                    {product.brand.name}
                  </Link>
                  <span>/</span>
                </>
              )}
              <span className="text-slate-600 font-medium line-clamp-1">{product.name}</span>
            </div>

            {/* ── Top section: Gallery + Info ── */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-12">
              {/* Gallery */}
              <div>
                <ProductImageGallery
                  images={variantImages}
                  thumbnail={product.thumbnail}
                  allVariantImages={[...(product.images || []), ...allVariantImages]}
                />
              </div>

              {/* Info panel */}
              <div className="flex flex-col gap-5">
                {/* Brand */}
                {product.brand && (
                  <Link
                    to={`/brands/${product.brand.slug}`}
                    className="text-xs font-bold uppercase tracking-widest text-violet-600 hover:text-violet-800 transition-colors"
                  >
                    {product.brand.name}
                  </Link>
                )}

                {/* Name + meta badges */}
                <div className="flex flex-col gap-2">
                  <h1 className="text-slate-900 leading-tight" style={{ fontSize: 54, fontWeight: 600 }}>
                    {product.name}
                    {selectedVariant?.storage && (
                      <span> {selectedVariant.storage}</span>
                    )}
                    {product.originType === "chinh_hang_vna" && (
                      <span className="text-slate-900"> | Chính hãng VNA</span>
                    )}
                  </h1>

                  {/* Tags badges */}
                  {(product.tags || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {(product.tags || []).map((tag, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                          style={{ background: "#f5f3ff", color: "#6d28d9", border: "1px solid #ddd6fe" }}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Variant picker */}
                <VariantPicker
                  variants={product.variants}
                  selectedVariant={selectedVariant}
                  onSelect={(v) => { setSelectedVariant(v); setQty(1); setStockWarn(false); }}
                  activeCoupons={product.activeCoupons || []}
                />

                {/* Quantity */}
                {selectedVariant?.stock > 0 && (
                  <div className="flex items-center gap-3">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">
                      Số lượng
                    </p>
                    <QuantityInput
                      value={qty}
                      max={selectedVariant.stock}
                      onChange={handleQtyChange}
                      size="md"
                    />
                    <span className="text-base text-slate-400">
                      / {selectedVariant.stock} có sẵn
                    </span>
                  </div>
                )}

                {/* CTA */}
                <button
                  onClick={handleAddToCart}
                  disabled={adding || !selectedVariant || selectedVariant.stock === 0}
                  className="flex items-center justify-center gap-2 w-full py-4 rounded-[8px] border-2 border-[#7c3aed] bg-[#7c3aed] text-base font-bold text-white transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer hover:text-[#7c3aed] hover:bg-white active:translate-y-0.5"
                >
                  {adding ? (
                    <span className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <ShoppingCart size={18} />
                      {selectedVariant?.stock === 0 ? "Hết hàng" : "Thêm vào giỏ hàng"}
                    </>
                  )}
                </button>

                {/* Policy badges – bảo hành, giao hàng, đổi trả */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {[
                    { icon: <Shield size={16} />, text: "Bảo hành 12 tháng", sub: "Chính hãng" },
                    { icon: <Truck size={16} />, text: "Giao hàng nhanh", sub: "1–3 ngày" },
                    { icon: <RotateCcw size={16} />, text: "Đổi trả 7 ngày", sub: "Không lý do" },
                  ].map((b) => (
                    <div
                      key={b.text}
                      className="flex flex-col items-center gap-1 px-2 py-3 rounded-lg border border-slate-100 text-center"
                      style={{ background: "#f8f7ff" }}
                    >
                      <span className="text-violet-600">{b.icon}</span>
                      <p className="text-[11px] font-black text-slate-800 leading-tight">{b.text}</p>
                      <p className="text-[10px] text-slate-500">{b.sub}</p>
                    </div>
                  ))}
                </div>

                {/* Thông số kỹ thuật – nằm dưới policy, cùng width btn */}
                {product.specs && Object.keys(product.specs).some((k) => product.specs[k]) && (
                  <SpecsTable specs={product.specs} />
                )}
              </div>
            </div>

            {/* ── Description (blocks only, no title, no specs) ── */}
            {product.description?.length > 0 && (
              <section className="mb-8">
                <ProductDescription blocks={product.description} />
              </section>
            )}

            {/* ── Reviews ── */}
            <section className="mb-12">
              <SectionTitle>Đánh giá từ khách hàng</SectionTitle>
              <ProductReviews
                productId={product._id}
                avgRating={product.avgRating}
                reviewCount={product.reviewCount}
                reviews={reviews}
                reviewTotal={reviewTotal}
                reviewLoading={reviewLoading}
                onLoadMore={loadMoreReviews}
                reviewPage={reviewPage}
                isLoggedIn={isLoggedIn}
              />
            </section>

            {/* ── Related products ── */}
            {(related.length > 0 || relatedLoading) && (
              <section>
                <SectionTitle>
                  Sản phẩm cùng thương hiệu{" "}
                  {product.brand?.name && (
                    <span className="text-violet-600">{product.brand.name}</span>
                  )}
                </SectionTitle>
                <ProductSection
                  title=""
                  products={related}
                  loading={relatedLoading}
                />
              </section>
            )}
          </main>
        )}
      </div>
      <Footer />
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function SectionTitle({ children }) {
  return (
    <h2 className="text-lg font-black text-slate-900 mb-4 pb-3 border-b border-slate-100">
      {children}
    </h2>
  );
}

function PageSkeleton() {
  return (
    <div className="w-[80%] mx-auto px-4 py-8 animate-pulse">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="rounded-2xl bg-slate-100" style={{ aspectRatio: "1/1" }} />
        <div className="flex flex-col gap-4">
          <div className="h-4 bg-slate-100 rounded w-24" />
          <div className="h-8 bg-slate-100 rounded w-3/4" />
          <div className="h-8 bg-slate-100 rounded w-1/2" />
          <div className="h-12 bg-slate-100 rounded-2xl" />
          <div className="h-14 bg-slate-100 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

const SPEC_LABELS = [
  { key: "screenSize",      label: "Kích thước màn hình" },
  { key: "screenTech",      label: "Công nghệ màn hình" },
  { key: "screen",          label: "Tính năng màn hình" },
  { key: "resolution",      label: "Độ phân giải" },
  { key: "camera",          label: "Camera sau" },
  { key: "frontCamera",     label: "Camera trước" },
  { key: "chipset",         label: "Chipset" },
  { key: "cpu",             label: "Loại CPU" },
  { key: "ram",             label: "RAM" },
  { key: "battery",         label: "Pin" },
  { key: "charging",        label: "Sạc" },
  { key: "os",              label: "Hệ điều hành" },
  { key: "sim",             label: "Thẻ SIM" },
  { key: "nfc",             label: "NFC" },
  { key: "connectivity",    label: "Kết nối" },
  { key: "dimensions",      label: "Kích thước" },
  { key: "weight",          label: "Khối lượng" },
  { key: "waterResistance", label: "Chống nước" },
  { key: "compatible",      label: "Tương thích" },
];

function SpecsTable({ specs }) {
  const rows = SPEC_LABELS.filter(({ key }) => specs[key]);
  if (!rows.length) return null;
  return (
    <div className="mt-1" style={{ background: "#f8f7ff", borderRadius: 8, padding: "0 16px" }}>
      <div className="py-4 mb-1">
        <h3
          className="tracking-tight"
          style={{
            fontSize: "0.95rem",
            fontWeight: 500,
            background: "linear-gradient(90deg, rgba(1,12,70,1), rgba(24,63,149,1) 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text",
          }}
        >
          Thông số kỹ thuật
        </h3>
      </div>
      <div>
        {rows.map(({ key, label }, idx) => (
          <div
            key={key}
            className="grid py-4"
            style={{
              gridTemplateColumns: "160px 1fr",
              borderTop: "1px solid rgba(0,0,0,0.08)",
            }}
          >
            <div className="text-sm font-bold text-slate-800 flex items-start pr-4">
              {label}
            </div>
            <div className="text-sm text-slate-500 leading-relaxed whitespace-pre-line">
              {Array.isArray(specs[key])
                ? specs[key].join(", ")
                : String(specs[key]).split("\n").map((line, i) => (
                    <span key={i} className="block">{line}</span>
                  ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}