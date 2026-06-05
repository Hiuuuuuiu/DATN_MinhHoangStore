import { Link } from "react-router";
import {
  ShoppingCart,
  User,
  Search,
  ChevronDown,
  Menu,
  X,
} from "lucide-react";
import { useAuthStore } from "@/stores/useAuthStore";
import { useState, useEffect } from "react";
import { brandService } from "@/services/brandService";
import NotificationBell from "@/components/NotificationBell";

const BRAND = "#7c3aed";

// Nav tĩnh – Sản Phẩm bỏ dropdown vì đây là website bán điện thoại
const NAV_ITEMS_STATIC = [
  { label: "Sản Phẩm", href: "/products" },
  { label: "Liên Hệ",  href: "/lien-he" },
  { label: "Đơn Hàng", href: "/orders" },
];

// ── DropdownLink dùng chung ────────────────────────────────────────────────
function DropdownLink({ child }) {
  const [hovered, setHovered] = useState(false);
  return (
    <Link
      to={child.href}
      className="flex items-center px-4 py-2.5 text-base font-medium transition-colors duration-200"
      style={{
        color: hovered ? BRAND : "rgba(255,255,255,0.65)",
        background: "transparent",
        cursor: "pointer",
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {child.label}
    </Link>
  );
}

// ── NavLink tĩnh (không có children) ──────────────────────────────────────
function NavLink({ item, scrolled }) {
  const [hovered, setHovered] = useState(false);
  const textColor = scrolled
    ? (hovered ? BRAND : "#1e293b")
    : (hovered ? BRAND : "rgba(255,255,255,0.88)");

  return (
    <Link
      to={item.href}
      className="flex items-center gap-1.5 px-4 py-2 text-base font-semibold select-none transition-colors duration-200"
      style={{ color: textColor, background: "transparent", cursor: "pointer" }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {item.label}
    </Link>
  );
}

// ── Brand dropdown – nhận brands từ prop (fetch 1 lần ở Navbar chính) ────────
function BrandDropdown({ scrolled, brands }) {
  const [hovered, setHovered] = useState(false);

  const textColor = scrolled
    ? (hovered ? BRAND : "#1e293b")
    : (hovered ? BRAND : "rgba(255,255,255,0.88)");

  return (
    <div className="relative group">
      <button
        className="flex items-center gap-1.5 px-4 py-2 text-base font-semibold select-none transition-colors duration-200"
        style={{ color: textColor, background: "transparent", cursor: "pointer", border: "none" }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        Thương Hiệu
        <ChevronDown
          size={13}
          className="transition-transform duration-200 group-hover:rotate-180"
          style={{ color: hovered ? BRAND : (scrolled ? "rgba(30,41,59,0.4)" : "rgba(255,255,255,0.38)") }}
        />
      </button>

      <div
        className="absolute left-0 top-full pt-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50"
        style={{ minWidth: 200 }}
      >
        <div
          className="py-1.5 overflow-hidden"
          style={{
            background: "rgba(10,12,28,0.97)",
            border: "1px solid rgba(255,255,255,0.09)",
            boxShadow: "0 24px 64px rgba(0,0,0,0.55)",
            backdropFilter: "blur(20px)",
            borderRadius: 5,
          }}
        >
          {/* Link xem tất cả */}
          {brands.map((b) => (
            <DropdownLink
              key={b._id}
              child={{ label: b.name, href: `/brands/${b.slug}` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Navbar chính ──────────────────────────────────────────────────────────
const Navbar = ({ initializing, heroBannerHeight, onSearchOpen, onCartOpen, fixedTop = false }) => {
  const { accessToken, user, signOut, loading } = useAuthStore();
  const isLoggedIn = !!accessToken && !!user;

  const [mobileOpen, setMobileOpen] = useState(false);
  const [phase, setPhase] = useState("top");
  const [mobileBrandsOpen, setMobileBrandsOpen] = useState(false);
  const [brands, setBrands] = useState([]);

  // Fetch brands 1 lần duy nhất – dùng chung cho desktop dropdown và mobile accordion
  useEffect(() => {
    brandService
      .getAll({ limit: 30 })
      .then((data) => {
        const list = (data.brands || data || []).filter((b) => b.isActive);
        setBrands(list);
      })
      .catch(() => setBrands([]));
  }, []);

  useEffect(() => {
    // Nếu fixedTop=true (trang không phải homepage), bỏ qua scroll logic
    if (fixedTop) return;
    const HIDE_AFTER = 40;
    const threshold  = heroBannerHeight ? heroBannerHeight - 10 : 400;
    const onScroll = () => {
      const y = window.scrollY;
      if (y <= HIDE_AFTER)      setPhase("top");
      else if (y < threshold)   setPhase("hero");
      else                      setPhase("past");
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [heroBannerHeight, fixedTop]);

  // Khi fixedTop, luôn dùng trạng thái "scrolled" (nền trắng, chữ tối)
  const isTransparent = fixedTop ? false : phase === "top";
  const isHidden      = fixedTop ? false : phase === "hero";
  const scrolled      = fixedTop ? true  : phase === "past";

  return (
    <header
      style={{
        position: "fixed",
        top: 0, left: 0, right: 0,
        zIndex: 50,
        height: 120,
        transition: "transform 0.42s cubic-bezier(0.4,0,0.2,1), background 0.35s ease, box-shadow 0.35s ease, border-color 0.35s ease",
        transform: isHidden ? "translateY(-100%)" : "translateY(0)",
        background: isTransparent
          ? "transparent"
          : scrolled
            ? "rgba(255,255,255,0.97)"
            : "rgba(10,12,28,0.97)",
        backdropFilter: isTransparent ? "none" : "blur(22px)",
        borderBottom: isTransparent
          ? "1px solid transparent"
          : scrolled
            ? "1px solid rgba(0,0,0,0.07)"
            : "1px solid rgba(255,255,255,0.07)",
        boxShadow: isTransparent ? "none" : "0 4px 32px rgba(0,0,0,0.10)",
      }}
    >
      <div className="w-[80%] mx-auto px-0 flex items-center gap-4 h-full">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-3 flex-shrink-0 mr-3" style={{ cursor: "pointer" }}>
          <div
            className="w-12 h-12 flex items-center justify-center border"
            style={{
              borderColor: scrolled ? "rgba(124,58,237,0.3)" : "rgba(255,255,255,0.25)",
              background: scrolled ? "rgba(124,58,237,0.1)" : "rgba(255,255,255,0.08)",
              borderRadius: 5,
            }}
          >
            <span className="font-black text-base tracking-tight" style={{ color: scrolled ? BRAND : "#fff" }}>MH</span>
          </div>
          <div className="hidden sm:block leading-none">
            <p className="font-bold text-base tracking-tight" style={{ color: scrolled ? "#1e293b" : "#fff" }}>Minh Hoàng</p>
            <p className="text-[10px] font-medium uppercase tracking-widest" style={{ color: scrolled ? "rgba(30,41,59,0.45)" : "rgba(255,255,255,0.42)" }}>Store</p>
          </div>
        </Link>

        {/* Nav links */}
        <nav className="hidden md:flex items-center gap-0 flex-shrink-0">
          <BrandDropdown scrolled={scrolled} brands={brands} />
          {NAV_ITEMS_STATIC.map((item) => (
            <NavLink key={item.label} item={item} scrolled={scrolled} />
          ))}
          {/* Brand dropdown động */}
        </nav>

        <div className="flex-1" />

        {/* Search button mở modal */}
        <button
          onClick={() => onSearchOpen?.()}
          className="hidden lg:flex items-center gap-2.5 px-5 py-2 transition-all duration-200 cursor-pointer"
          style={{
            // background: scrolled ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.12)",
            // border: scrolled ? "1px solid rgba(0,0,0,0.10)" : "1px solid rgba(255,255,255,0.22)",
            width: 260,
            borderRadius: 8,
            outline:"none",
            boxShadow: "-2px 0 0px #7c3aed",
          }}
        >
          <Search size={14} style={{ color: "#7c3aed" }} />
          <span className="flex-1 text-left text-[15px]" style={{ color: scrolled ? "rgba(0,0,0,0.38)" : "rgba(255,255,255,0.45)" }}>
            Bạn muốn mua gì...
          </span>
        </button>

        {/* Cart – mở modal thay vì redirect */}
        <IconBtnAction onClick={() => onCartOpen?.()} title="Giỏ hàng" scrolled={scrolled}>
          <ShoppingCart size={19} />
        </IconBtnAction>

        {/* Notification Bell – chỉ hiển thị khi đã đăng nhập */}
        {isLoggedIn && <NotificationBell scrolled={scrolled} />}

        {/* User */}
        {initializing || loading ? (
          <div className="w-10 h-10 rounded-full animate-pulse bg-white/10" />
        ) : isLoggedIn ? (
          <UserMenu user={user} signOut={signOut} scrolled={scrolled} />
        ) : (
          <AuthButton scrolled={scrolled} />
        )}
      </div>
    </header>
  );
};

function AuthButton({ scrolled }) {
  const [hov, setHov] = useState(false);
  return (
    <Link
      to="/signin"
      title="Đăng nhập"
      className="flex items-center gap-2 py-2.5 text-base font-semibold transition-all duration-200"
      style={{
        color: hov ? BRAND : (scrolled ? "#333" : "rgba(255,255,255,0.80)"),
        borderRadius: 8,
        cursor: "pointer",
      }}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
    >
      <User size={19} />
      <span className="hidden sm:inline"></span>
    </Link>
  );
}

function IconBtn({ to, title, children, scrolled }) {
  const [hov, setHov] = useState(false);
  return (
    <Link
      to={to}
      title={title}
      className="w-10 h-10 flex items-center justify-center transition-all duration-200"
      style={{
        color: hov ? BRAND : (scrolled ? "#475569" : "rgba(255,255,255,0.80)"),
        background: hov ? (scrolled ? "rgba(124,58,237,0.08)" : "rgba(255,255,255,0.10)") : "transparent",
        borderRadius: 5,
        cursor: "pointer",
      }}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
    >
      {children}
    </Link>
  );
}

function IconBtnAction({ onClick, title, children, scrolled }) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      title={title}
      className="w-10 h-10 flex items-center justify-center transition-all duration-200"
      style={{
        color: hov ? BRAND : (scrolled ? "#475569" : "rgba(255,255,255,0.80)"),
        background: "transparent",
        borderRadius: 5,
        cursor: "pointer",
        border: "none",
      }}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
    >
      {children}
    </button>
  );
}

function UserMenu({ user, signOut, scrolled }) {
  const [hov, setHov] = useState(false);
  return (
    <div className="relative group">
      <button
        className="w-10 h-10 flex items-center justify-center transition-all duration-200"
        title={user.displayName || user.username}
        style={{
          background: "transparent",
          color: hov ? BRAND : (scrolled ? "#475569" : "rgba(255,255,255,0.85)"),
          borderRadius: 8,
          cursor: "pointer",
        }}
        onMouseEnter={() => setHov(true)}
        onMouseLeave={() => setHov(false)}
      >
        <User size={17} />
      </button>

      <div
        className="absolute right-0 top-full mt-2 w-52 py-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50"
        style={{
          background: "rgba(10,12,28,0.97)",
          border: "1px solid rgba(255,255,255,0.09)",
          boxShadow: "0 24px 64px rgba(0,0,0,0.55)",
          backdropFilter: "blur(20px)",
          borderRadius: 5,
        }}
      >
        <div className="px-4 py-2.5 mb-1 border-b border-white/5">
          <p className="text-white text-base font-semibold truncate">{user.displayName || user.username}</p>
          <p className="text-xs mt-0.5 truncate text-white/40">{user.email}</p>
        </div>
        <DropdownLink child={{ label: "Tài khoản", href: "/account" }} />
        <button
          onClick={signOut}
          className="w-full flex items-center px-4 py-2.5 text-base font-medium transition-colors duration-200 text-left"
          style={{ color: "#f87171", cursor: "pointer" }}
        >
          Đăng xuất
        </button>
      </div>
    </div>
  );
}

export default Navbar;