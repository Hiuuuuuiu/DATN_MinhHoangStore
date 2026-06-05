import { Link } from "react-router";
import { MapPin, Phone, Mail, Facebook, Youtube } from "lucide-react";

// ── Simple TikTok icon (lucide không có) ──────────────────────────────────────
function TikTokIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.84a8.27 8.27 0 0 0 4.84 1.54V6.94a4.85 4.85 0 0 1-1.07-.25z"/>
    </svg>
  );
}

const BRAND = "#7c3aed";

const FOOTER_LINKS = [
  {
    title: "Sản phẩm",
    links: [
      { label: "Điện thoại", href: "/products" },
      { label: "Thương hiệu", href: "/products?view=brands" },
    ],
  },
  {
    title: "Hỗ trợ",
    links: [
      { label: "Chính sách đổi trả", href: "/chinh-sach" },
      { label: "Liên hệ", href: "/lien-he" },
    ],
  },
  {
    title: "Công ty",
    links: [
      { label: "Giới thiệu", href: "/gioi-thieu" },
      { label: "Tuyển dụng", href: "/tuyen-dung" },
    ],
  },
];

const SOCIALS = [
  { icon: <Facebook size={18} />, href: "https://facebook.com", label: "Facebook" },
  {
    icon: (
      <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
      </svg>
    ),
    href: "https://instagram.com",
    label: "Instagram",
  },
  { icon: <Youtube size={18} />, href: "https://youtube.com", label: "YouTube" },
  { icon: <TikTokIcon size={18} />, href: "https://tiktok.com", label: "TikTok" },
];

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-100 bg-white">
      {/* ── Top section ─────────────────────────────────────────────────────── */}
      <div className="w-[80%] mx-auto px-0 py-12">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-5">

          {/* Brand column */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-3 w-fit">
              <div
                className="w-10 h-10 flex items-center justify-center rounded-lg border"
                style={{ borderColor: "rgba(124,58,237,0.3)", background: "rgba(124,58,237,0.08)" }}
              >
                <span className="font-black text-base tracking-tight" style={{ color: BRAND }}>MH</span>
              </div>
              <div className="leading-none">
                <p className="font-bold text-base tracking-tight text-slate-800">Minh Hoàng</p>
                <p className="text-[10px] font-medium uppercase tracking-widest text-slate-400">Store</p>
              </div>
            </Link>

            <p className="text-base text-slate-500 leading-relaxed max-w-xs">
              Chuyên cung cấp điện thoại chính hãng, hàng nhập khẩu chất lượng cao với giá tốt nhất thị trường.
            </p>

            {/* Contact info */}
            <div className="flex flex-col gap-2 text-base text-slate-500">
              <div className="flex items-start gap-2">
                <MapPin size={14} className="flex-shrink-0 mt-0.5" style={{ color: BRAND }} />
                <span>Cẩm La, Kiến Thụy, Hải Phòng, Việt Nam</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone size={14} className="flex-shrink-0" style={{ color: BRAND }} />
                <a href="tel:+84000000000" className="hover:text-slate-800 transition-colors">+84 000 000 000</a>
              </div>
              <div className="flex items-center gap-2">
                <Mail size={14} className="flex-shrink-0" style={{ color: BRAND }} />
                <a href="mailto:contact@minhhoangstore.vn" className="hover:text-slate-800 transition-colors">
                  contact@minhhoangstore.vn
                </a>
              </div>
            </div>

            {/* Socials */}
            <div className="flex items-center gap-2 mt-1">
              {SOCIALS.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-violet-300 hover:text-violet-600 hover:bg-violet-50 transition-all"
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Link columns */}
          {FOOTER_LINKS.map((col) => (
            <div key={col.title} className="flex flex-col gap-3">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-800">{col.title}</p>
              <ul className="flex flex-col gap-2">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.href}
                      className="text-base text-slate-500 hover:text-violet-600 transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}
