import { useState, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * ProductImageGallery
 * - Ảnh chính lớn ở trên
 * - Thumbnails hàng ngang: căn giữa, fade 2 đầu, btn scroll khi overflow
 */
const ProductImageGallery = ({ images = [], thumbnail, allVariantImages = [] }) => {
  const seen = new Set();
  const allImages = [];
  for (const img of [thumbnail, ...images, ...allVariantImages]) {
    if (img && !seen.has(img)) { seen.add(img); allImages.push(img); }
  }

  const [active, setActive] = useState(0);
  const [canScrollLeft, setCanScrollLeft]   = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const stripRef = useRef(null);

  useEffect(() => { setActive(0); }, [thumbnail, images.join(",")]);

  const checkScroll = () => {
    const el = stripRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    checkScroll();
    const el = stripRef.current;
    if (!el) return;
    el.addEventListener("scroll", checkScroll, { passive: true });
    const ro = new ResizeObserver(checkScroll);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", checkScroll); ro.disconnect(); };
  }, [allImages.length]);

  const scroll = (dir) => {
    stripRef.current?.scrollBy({ left: dir * 200, behavior: "smooth" });
  };

  if (!allImages.length) {
    return (
      <div className="flex flex-col gap-3">
        <div className="w-full bg-slate-100 rounded-2xl" style={{ aspectRatio: "1/1" }} />
      </div>
    );
  }

  const showBtns = true;

  return (
    <div className="flex flex-col gap-7">
      {/* ── Ảnh chính ────────────────────────────────────────────────── */}
      <div
        className="relative w-full rounded-[8px] overflow-hidden bg-slate-50 group shadow-[0px_0px_14px_rgba(0,0,0,0.2)]"
        style={{ height: 500 }}
      >
        <img
          src={allImages[active] || "/placeholder.png"}
          alt="product"
          className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-105"
          onError={(e) => { e.target.src = "/placeholder.png"; }}
        />
        {allImages.length > 1 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
            {allImages.map((_, i) => (
              <button
                key={i}
                onClick={() => setActive(i)}
                className="rounded-full transition-all duration-200 cursor-pointer"
                style={{
                  width: active === i ? 18 : 6,
                  height: 6,
                  background: active === i ? "#7c3aed" : "rgba(0,0,0,0.18)",
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Thumbnails hàng ngang ─────────────────────────────────── */}
      {allImages.length > 1 && (
        <div className="relative flex items-center">
          {/* Btn trái */}
          {showBtns && (
            <button
              onClick={() => scroll(-1)}
              disabled={!canScrollLeft}
              className="flex-shrink-0 z-10 w-7 h-7 flex items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm text-slate-500 transition-all duration-150 disabled:opacity-30 disabled:cursor-not-allowed hover:border-violet-400 hover:text-violet-600 mr-2"
            >
              <ChevronLeft size={15} />
            </button>
          )}

          {/* Wrapper fade + scroll */}
          <div className="relative flex-1 overflow-hidden">
          {/* Strip */}
            <div
              ref={stripRef}
              className="flex gap-2 overflow-x-auto pb-1 justify-center"
              style={{ scrollbarWidth: "none" }}
            >
              <style>{`.thumb-scroll::-webkit-scrollbar{display:none}`}</style>
              {allImages.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setActive(i)}
                  className="flex-shrink-0 rounded-xl overflow-hidden transition-all duration-200 cursor-pointer"
                  style={{
                    width: 64,
                    height: 64,
                    border: active === i ? "2px solid #7c3aed" : "2px solid transparent",
                    background: "#f8fafc",
                    boxShadow: active === i ? "0 0 0 1px #c4b5fd" : "0 0 0 1px rgba(0,0,0,0.08)",
                    outline: "none",
                  }}
                >
                  <img
                    src={img || "/placeholder.png"}
                    alt={`thumb-${i}`}
                    className="w-full h-full object-cover"
                    onError={(e) => { e.target.src = "/placeholder.png"; }}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Btn phải */}
          {showBtns && (
            <button
              onClick={() => scroll(1)}
              disabled={!canScrollRight}
              className="flex-shrink-0 z-10 w-7 h-7 flex items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm text-slate-500 transition-all duration-150 disabled:opacity-30 disabled:cursor-not-allowed hover:border-violet-400 hover:text-violet-600 ml-2"
            >
              <ChevronRight size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default ProductImageGallery;