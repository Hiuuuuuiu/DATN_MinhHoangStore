import { useAuthStore } from "@/stores/useAuthStore";
import { useCartStore } from "@/stores/useCartStore";
import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router";
import { isCouponActive } from "@/lib/couponUtils";

import Navbar from "@/components/home/Navbar";
import HeroBannerSlider from "@/components/home/HeroBannerSlider";
import BrandBar from "@/components/home/BrandBar";
import ProductSection from "@/components/home/ProductSection";
import SearchModal from "@/components/home/SearchModal";
import CartModal from "@/components/home/CartModal";
import GuestCartDrawer from "@/components/home/GuestCartDrawer";
import Footer from "@/components/home/Footer";

import { productService } from "@/services/productService";
import { behaviourService } from "@/services/behaviourService";

/* ── Generic data-fetch hook (giữ nguyên pattern cũ) ─────────────────────── */
const useProducts = (fetcher, deps = []) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetcher()
      .then((data) => {
        if (!cancelled) setProducts(data?.products || data?.recommendations || data || []);
      })
      .catch(() => { if (!cancelled) setProducts([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { products, loading };
};

/* ── HomePage ─────────────────────────────────────────────────────────────── */
const HomePage = () => {
  const { accessToken, user, refresh, fetchMe } = useAuthStore();

  // FIX: dùng useCartStore thay local useState để cart đồng bộ xuyên trang
  const { cartOpen, openCart, closeCart } = useCartStore();

  const [initializing, setInitializing] = useState(true);
  const [bannerHeight, setBannerHeight] = useState(null);
  const [searchOpen, setSearchOpen]     = useState(false);
  const navigate = useNavigate();

  /* Auth init */
  useEffect(() => {
    const init = async () => {
      if (!accessToken) { try { await refresh({ silent: true }); } catch (_) {} }
      if (accessToken && !user) await fetchMe({ silent: true });
      setInitializing(false);
    };
    init();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* Redirect admin/staff */
  useEffect(() => {
    if (!initializing && user && ["admin", "nhanvien"].includes(user.role)) {
      navigate("/admin", { replace: true });
    }
  }, [initializing, user]); // eslint-disable-line react-hooks/exhaustive-deps

  // FIX: chỉ cần accessToken (không cần chờ user object) để check sớm hơn
  const isLoggedIn = !!accessToken;

  /* ── Behaviour activity check ────────────────────────────────────────────
   * Bug cũ: isLoggedIn = accessToken && user → luôn false lúc đầu vì user
   * được fetch async. Dẫn đến recommended dep = [false, false] không đổi,
   * recommendations không bao giờ được gọi dù đã login.
   *
   * Fix: dùng activityChecked gate – chỉ trigger recommendations fetch sau
   * khi biết chắc user có hay không có activity, tránh gọi 2 lần.
   */
  const [hasActivity, setHasActivity]     = useState(false);
  const [activityChecked, setActivityChecked] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) {
      setHasActivity(false);
      setActivityChecked(true);
      return;
    }
    behaviourService
      .hasActivity()
      .then((d) => setHasActivity(d?.hasActivity ?? false))
      .catch(() => setHasActivity(false))
      .finally(() => setActivityChecked(true));
  }, [isLoggedIn]);

  /* ── Product sections ───────────────────────────────────────────────────── */
  const { products: featured, loading: loadFeatured } = useProducts(
    () => productService.getFeatured({ limit: 10 }), []
  );

  const { products: newProducts, loading: loadNew } = useProducts(
    () => productService.getAll({ sort: "newest", limit: 10 }), []
  );

  /* Recommendations:
   * - Logged-in + có activity → personalised (multi-signal algorithm)
   * - Logged-in + chưa activity → public popular (behaviourService tự fallback)
   * - Guest → public popular (behaviourService.getRecommend route đúng endpoint)
   * Chờ activityChecked để không gọi 2 lần khi hasActivity thay đổi từ false→true
   */
  const { products: recommended, loading: loadRec } = useProducts(
    () => {
      if (!activityChecked) return Promise.resolve({ recommendations: [] });
      return behaviourService.getRecommend();
    },
    [activityChecked, isLoggedIn]
  );

  const { products: onSale, loading: loadSale } = useProducts(
    () =>
      productService.getAll({ sort: "newest", limit: 30 }).then((d) => ({
        products: (d.products || [])
          .filter((p) => {
            // Chỉ hiện sản phẩm đã được áp mã coupon active – chưa áp mã thì KHÔNG hiện
            const hasActiveCoupon = (p.activeCoupons || []).some(isCouponActive);
            return hasActiveCoupon;
          })
          .slice(0, 10),
      })),
    []
  );

  /* Tiêu đề thay đổi theo context */
  const recTitle    = isLoggedIn && hasActivity ? "Dành riêng cho bạn" : "Có thể bạn quan tâm";
  const recSubtitle = isLoggedIn && hasActivity
    ? "Dựa trên lịch sử xem & mua hàng của bạn"
    : "Sản phẩm được đánh giá cao nhất";

  return (
    <div className="min-h-screen" style={{ background: "#fff" }}>
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Cart: logged-in → server CartModal, guest → localStorage GuestCartDrawer */}
      {isLoggedIn
        ? <CartModal open={cartOpen} onClose={closeCart} />
        : <GuestCartDrawer open={cartOpen} onClose={closeCart} />
      }

      <Navbar
        initializing={initializing}
        heroBannerHeight={bannerHeight}
        onSearchOpen={() => setSearchOpen(true)}
        onCartOpen={openCart}
      />

      <HeroBannerSlider onHeightChange={setBannerHeight} />

      <main className="w-[80%] mx-auto px-4 pb-16">
        <BrandBar />
        <div className="h-px bg-slate-100 my-2" />

        {/* Sản phẩm nổi bật */}
        <ProductSection
          title="Sản phẩm nổi bật"
          subtitle="Đánh giá cao · Bán chạy nhất cửa hàng"
          icon="⭐"
          products={featured}
          loading={loadFeatured}
          viewAllLink="/products?featured=true"
          getBadge={(p) =>
            p.avgRating >= 4.8 && p.reviewCount >= 5
              ? { label: "TOP", bg: "#f59e0b", color: "#1e293b" }
              : null
          }
          accentColor="#f59e0b"
        />

        <div className="h-px bg-slate-100 mb-2" />

        {/* Hàng mới về */}
        <ProductSection
          title="Hàng mới về"
          subtitle="Vừa ra mắt · Luôn được test trước khi giao"
          icon="🔥"
          products={newProducts}
          loading={loadNew}
          viewAllLink="/products?sort=newest"
          accentColor="#10b981"
        />

        {/* Gợi ý / Dành riêng – hiện cho TẤT CẢ (guest + logged-in) */}
        {(loadRec || recommended.length > 0) && (
          <>
            <div className="h-px bg-slate-100 mb-2" />
            <ProductSection
              title={recTitle}
              subtitle={recSubtitle}
              icon="✨"
              products={recommended}
              loading={loadRec}
              viewAllLink="/products"
              accentColor="#7c3aed"
            />
          </>
        )}

        {/* Đang khuyến mãi */}
        {(loadSale || onSale.length > 0) && (
          <>
            <div className="h-px bg-slate-100 mb-2" />
            <ProductSection
              title="Đang khuyến mãi"
              subtitle="Giảm giá hấp dẫn · Số lượng có hạn"
              icon="🏷️"
              products={onSale}
              loading={loadSale}
              viewAllLink="/products?onSale=true"
              accentColor="#ef4444"
            />
          </>
        )}

        {/* Footer CTA */}
        <div
          className="mt-10 rounded-2xl overflow-hidden relative flex flex-col sm:flex-row items-start sm:items-center justify-between px-8 py-8 gap-4"
          style={{ background: "linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #a855f7 100%)" }}
        >
          <div>
            <p className="text-white/60 text-xs font-medium uppercase tracking-widest mb-1">Minh Hoàng Store</p>
            <h3 className="text-white text-xl md:text-2xl font-black leading-tight max-w-xs">
              Tự mình cầm thử trước khi gear đến tay bạn
            </h3>
          </div>
          <Link
            to="/products"
            className="flex-shrink-0 px-6 py-3 rounded-lg bg-white text-violet-700 font-bold text-base hover:-translate-y-px hover:shadow-lg active:translate-y-0.5 hover:bg-yellow-400 hover:text-slate-900 transition-colors shadow-lg"
          >
            Xem tất cả sản phẩm
          </Link>
          <div className="absolute right-32 top-1/2 -translate-y-1/2 w-40 h-40 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute right-20 top-0 w-24 h-24 rounded-full bg-white/5 pointer-events-none" />
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default HomePage;
