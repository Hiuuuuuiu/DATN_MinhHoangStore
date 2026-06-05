import { useEffect, useState, useRef, useCallback } from "react";
import { bannerService } from "@/services/bannerService";
import { Link } from "react-router";

const SLIDE_DURATION = 6000; // ms — khớp với CSS animation 6s
const BANNER_HEIGHT  = "80vh";
const BANNER_MIN     = 600;

// ─── SVG Progress Dot ────────────────────────────────────────────────────────
// animKey unique per slide → tên keyframe unique → browser KHÔNG cache lại animation cũ
function ProgressDot({ index, isActive, animKey, onClick }) {
  const SIZE   = 34;
  const STROKE = 2.5;
  const R      = (SIZE - STROKE * 2) / 2;
  const CIRC   = 2 * Math.PI * R;
  const anim   = `dot-ring-${animKey}`;

  return (
    <button
      onClick={onClick}
      className="relative flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
      style={{ width: SIZE, height: SIZE, flexShrink: 0 }}
    >
      <svg
        width={SIZE} height={SIZE}
        className="absolute inset-0"
        style={{ transform: "rotate(-90deg)" }}
      >
        {/* Track ring */}
        <circle
          cx={SIZE / 2} cy={SIZE / 2} r={R}
          fill="none"
          stroke={isActive ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.28)"}
          strokeWidth={STROKE}
        />
        {/* Progress arc – tên animation unique → luôn chạy lại từ đầu */}
        {isActive && (
          <circle
            cx={SIZE / 2} cy={SIZE / 2} r={R}
            fill="none"
            stroke="#f59e0b"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC}
            style={{ animation: `${anim} ${SLIDE_DURATION}ms linear forwards` }}
          />
        )}
      </svg>

      {/* Số */}
      <span
        className="relative z-10 font-bold leading-none select-none"
        style={{ fontSize: 11, color: isActive ? "#f59e0b" : "rgba(255,255,255,0.65)" }}
      >
        {index + 1}
      </span>

      {/* Keyframe với tên unique → browser tạo animation mới mỗi lần */}
      {isActive && (
        <style>{`
          @keyframes ${anim} {
            from { stroke-dashoffset: ${CIRC}; }
            to   { stroke-dashoffset: 0; }
          }
        `}</style>
      )}
    </button>
  );
}

// ─── HeroBannerSlider ─────────────────────────────────────────────────────────
const HeroBannerSlider = ({ onHeightChange }) => {
  const [banners, setBanners] = useState([]);
  const [current, setCurrent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [contentVisible, setContentVisible] = useState(true); // fade nội dung
  const [animKey, setAnimKey] = useState(0); // tăng mỗi lần slide → force remount dot

  const currentRef  = useRef(0);
  const totalRef    = useRef(0);
  const busyRef     = useRef(false);
  const intervalRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    bannerService
      .getAll({ position: "hero", includeInactive: false })
      .then((data) => {
        const list   = data.banners || data || [];
        const active = list.filter((b) => b.isActive && b.position === "hero");
        totalRef.current = active.length;
        setBanners(active);
      })
      .catch(() => { totalRef.current = 0; setBanners([]); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!containerRef.current || !onHeightChange) return;
    const ro = new ResizeObserver((e) => onHeightChange(e[0].contentRect.height));
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [onHeightChange]);

  // ── goTo: fade content → swap bg → fade content in ──
  const goTo = useCallback((rawIdx) => {
    const total = totalRef.current;
    if (busyRef.current || total === 0) return;
    const nextIdx = ((rawIdx % total) + total) % total;
    // Chỉ skip khi total=1 (1 banner duy nhất, không cần chuyển)
    if (nextIdx === currentRef.current && total === 1) return;

    busyRef.current = true;
    setContentVisible(false); // fade out chữ

    setTimeout(() => {
      currentRef.current = nextIdx;
      setCurrent(nextIdx);
      setAnimKey((k) => k + 1); // force dot remount
      setContentVisible(true);  // fade in chữ
      busyRef.current = false;
    }, 400);
  }, []);

  const startInterval = useCallback(() => {
    clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      // Dùng ref để không bao giờ stale, loop lại từ đầu khi hết
      const next = (currentRef.current + 1) % totalRef.current;
      goTo(next);
    }, SLIDE_DURATION);
  }, [goTo]);

  useEffect(() => {
    if (banners.length <= 1) return;
    startInterval();
    return () => clearInterval(intervalRef.current);
  }, [banners.length, startInterval]);

  const handlePrev = () => { goTo(currentRef.current - 1); startInterval(); };
  const handleNext = () => { goTo(currentRef.current + 1); startInterval(); };
  const handleDot  = (i) => { goTo(i); startInterval(); };

  // ── Loading ──
  if (loading) {
    return (
      <div ref={containerRef}>
        <div className="relative w-full animate-pulse"
          style={{ height: BANNER_HEIGHT, minHeight: BANNER_MIN, background: "#0c0a1e" }}>
          
        </div>
      </div>
    );
  }

  // ── No banners fallback ──
  if (banners.length === 0) {
    return (
      <div ref={containerRef}>
        <div className="relative w-full flex items-center justify-center"
          style={{ height: BANNER_HEIGHT, minHeight: BANNER_MIN, background: "linear-gradient(135deg,#0c0a1e,#111827)" }}>
          
          <div className="text-center px-6">
            <h2 className="text-white" style={{ fontSize: "clamp(2.5rem,7vw,5.5rem)", fontWeight: 600 }}>
              ĐIỆN THOẠI CHÍNH HÃNG
            </h2>
            <Link to="/products"
              className="mt-8 inline-flex items-center px-10 py-4 rounded-lg font-bold text-base shadow-xl transition-all duration-200 hover:-translate-y-px hover:shadow-2xl active:translate-y-0.5"
              style={{ background: "#f59e0b", color: "#0f172a", cursor: "pointer" }}>
              Khám phá ngay
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const banner = banners[current];

  return (
    <div ref={containerRef}>
      <div
        className="relative w-full overflow-hidden"
        style={{ height: BANNER_HEIGHT, minHeight: BANNER_MIN }}
      >

        {/* ── Tất cả ảnh nền — opacity crossfade ── */}
        {banners.map((b, i) => (
          <div
            key={b._id}
            className="absolute inset-0"
            style={{
              opacity: i === current ? 1 : 0,
              transition: "opacity 0.6s ease",
              pointerEvents: "none",
            }}
          >
            <img src={b.imageUrl} alt={b.title} className="w-full h-full object-cover" />
          </div>
        ))}

        {/* Lớp làm tối nhẹ giúp ảnh sắc nét hơn */}
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: "rgba(0,0,0,0.25)" }} />

        {/* Gradient overlay – nổi bật title */}
        <div className="absolute inset-0 pointer-events-none"
          style={{
            background: "radial-gradient(ellipse 85% 75% at 50% 60%, rgba(0,0,0,0.10) 0%, rgba(0,0,0,0.62) 100%)",
          }} />

        {/* Bottom fade */}
        <div className="absolute bottom-0 left-0 right-0 h-32 pointer-events-none"
          style={{ background: "linear-gradient(to top, rgba(0,0,0,0.58), transparent)" }} />

        {/* ── Nội dung banner ── */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-center text-center px-6"
          style={{
            opacity: contentVisible ? 1 : 0,
            transform: contentVisible ? "translateY(0)" : "translateY(10px)",
            transition: "opacity 0.4s ease, transform 0.4s ease",
          }}
        >
          {banner.subtitle && (
            <p className="text-[11px] md:text-base font-semibold uppercase tracking-[0.18em] mb-5"
              style={{ color: "rgba(255,255,255,0.58)" }}>
              {banner.subtitle}
            </p>
          )}

          <h2
            className="text-white leading-tight"
            style={{
              fontSize: "clamp(2.4rem, 6.5vw, 5.5rem)",
              fontWeight: 600,
              maxWidth: 760,
              textShadow: "0 2px 6px rgba(0,0,0,0.50), 0 8px 40px rgba(0,0,0,0.38)",
              letterSpacing: "-0.01em",
            }}
          >
            {banner.title}
          </h2>

          {/* CTA — hiển thị khi có linkUrl */}
          {banner.linkUrl ? (
            <Link to={banner.linkUrl}
                className="
                  mt-9
                  inline-flex items-center
                  rounded-lg
                  border border-[#f59e0b]
                  bg-[#f59e0b]
                  px-10 py-4
                  text-base font-bold
                  text-[#0f172a]
                  transition-all duration-200
                  hover:bg-white
                  hover:text-[#0f172a]
                "
                style={{
                  boxShadow:
                    "0 8px 32px rgba(245,158,11,0.38), 0 2px 8px rgba(0,0,0,0.22)",
                }}
              >
                {banner.linkLabel || "Tìm hiểu thêm"}
              </Link>
          ) : (
            // Fallback CTA nếu backend chưa nhập linkUrl
            <Link
              to="/products"
              className="mt-9 inline-flex items-center px-10 py-4 rounded-lg font-bold text-base transition-all duration-200 hover:-translate-y-px hover:shadow-2xl active:translate-y-0.5"
              style={{
                background: "#f59e0b",
                color: "#0f172a",
                boxShadow: "0 8px 32px rgba(245,158,11,0.38)",
              }}
            >
              Xem ngay
            </Link>
          )}
        </div>

        {/* ── Click zones trái / phải ── */}
        {banners.length > 1 && (
          <>
            <button
              onClick={handlePrev}
              aria-label="Slide trước"
              className="absolute left-0 top-0 h-full w-[12%] cursor-pointer"
              style={{ background: "transparent" }}
            />
            <button
              onClick={handleNext}
              aria-label="Slide tiếp"
              className="absolute right-0 top-0 h-full w-[12%] cursor-pointer"
              style={{ background: "transparent" }}
            />

            {/* Dots progress */}
            <div className="absolute bottom-5 right-5 flex gap-2 z-10">
              {banners.map((_, i) => (
                <ProgressDot
                  key={i}
                  index={i}
                  isActive={i === current}
                  animKey={i === current ? animKey : 0}
                  onClick={() => handleDot(i)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default HeroBannerSlider;
