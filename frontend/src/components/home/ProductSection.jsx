import { useRef } from "react";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { Link } from "react-router";
import ProductCard from "./ProductCard";

const ProductSection = ({
  title,
  subtitle,
  icon,
  products = [],
  loading = false,
  viewAllLink,
  getBadge,
  accentColor = "#7c3aed",
}) => {
  const scrollRef = useRef(null);

  const scroll = (dir) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 300, behavior: "smooth" });
  };

  if (!loading && products.length === 0) return null;

  return (
    <section className="py-6">
      {/* Header */}
      <div className="flex items-end justify-between mb-4 px-0.5">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            {icon && <span style={{ fontSize: 16, lineHeight: 1 }}>{icon}</span>}
            <h2
              className="text-slate-900 tracking-tight"
              style={{ fontSize: 46, fontWeight: 700 }}
            >
              {title}
            </h2>
          </div>
          {subtitle && (
            <p className="text-base text-slate-400 font-medium">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {viewAllLink && (
            <Link
              to={viewAllLink}
              className="flex items-center gap-1 text-base font-bold transition-all text-slate-500 hover:text-slate-800"
            >
              Xem tất cả <ArrowRight size={13} />
            </Link>
          )}
          <div className="flex gap-1 ml-1">
            <button
              onClick={() => scroll(-1)}
              className="w-7 h-7 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 hover:border-slate-300 transition-all cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              onClick={() => scroll(1)}
              className="w-7 h-7 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 hover:border-slate-300 transition-all cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Scroll ngang 1 hàng, tối đa 5 card nhìn thấy cùng lúc */}
      <div
        ref={scrollRef}
        className="flex gap-3 overflow-x-auto pb-2 scroll-smooth"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        <style>{`
          .product-scroll::-webkit-scrollbar { display: none; }
        `}</style>
        {loading
          ? Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="flex-shrink-0 rounded-lg bg-slate-100 animate-pulse"
                style={{ width: "calc((100% - 48px) / 5)", minWidth: 160, height: 280 }}
              />
            ))
          : products.map((p) => (
              <div key={p._id} className="flex-shrink-0" style={{ width: "calc((100% - 48px) / 5)", minWidth: 160 }}>
                <ProductCard product={p} badge={getBadge?.(p)} />
              </div>
            ))}
      </div>
    </section>
  );
};

export default ProductSection;
