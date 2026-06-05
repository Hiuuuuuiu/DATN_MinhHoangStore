import { useState, useEffect } from "react";
import { Star, User, ChevronDown, ShoppingBag, CheckCircle, Clock } from "lucide-react";
import { reviewService } from "@/services/reviewService";
import { toast } from "sonner";

const formatDate = (d) =>
  new Date(d).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

// ── StarRow ───────────────────────────────────────────────────────────────────
function StarRow({ value, size = 14, interactive = false, onChange }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => {
        const filled = interactive ? (hovered || value) >= s : value >= s;
        return (
          <Star
            key={s}
            size={size}
            className={`transition-colors ${interactive ? "cursor-pointer" : ""}`}
            style={{ fill: filled ? "#f59e0b" : "#e2e8f0", color: filled ? "#f59e0b" : "#e2e8f0" }}
            onMouseEnter={() => interactive && setHovered(s)}
            onMouseLeave={() => interactive && setHovered(0)}
            onClick={() => interactive && onChange?.(s)}
          />
        );
      })}
    </div>
  );
}

// ── ReviewForm ────────────────────────────────────────────────────────────────
function ReviewForm({ productId, onSubmitted }) {
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!rating) return toast.error("Vui lòng chọn số sao");
    setSubmitting(true);
    try {
      await reviewService.create(productId, { rating, content });
      toast.success("Cảm ơn bạn đã đánh giá! Đánh giá sẽ được duyệt sớm.");
      setContent("");
      setRating(5);
      onSubmitted?.();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Không thể gửi đánh giá");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-violet-100 p-5 bg-violet-50 flex flex-col gap-3">
      <div className="flex items-center gap-2 mb-1">
        <CheckCircle size={16} className="text-violet-500" />
        <p className="text-base font-bold text-violet-800">Viết đánh giá của bạn</p>
      </div>
      <div className="flex items-center gap-2">
        <StarRow value={rating} size={22} interactive onChange={setRating} />
        <span className="text-base text-slate-500 font-medium">
          {["", "Rất tệ", "Tệ", "Bình thường", "Tốt", "Xuất sắc"][rating]}
        </span>
      </div>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Chia sẻ trải nghiệm của bạn với sản phẩm này..."
        maxLength={1000}
        rows={3}
        className="w-full text-base rounded-lg border border-slate-200 px-4 py-3 resize-none focus:outline-none focus:ring-2 focus:ring-violet-500/30 bg-white"
      />
      <div className="flex items-center justify-between">
        <span className="text-base text-slate-400">{content.length}/1000</span>
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="px-5 py-2 rounded-lg text-base font-bold text-white transition-all duration-200 disabled:opacity-50 cursor-pointer hover:-translate-y-px hover:shadow-md active:translate-y-0.5"
          style={{ background: "#7c3aed" }}
        >
          {submitting ? "Đang gửi..." : "Gửi đánh giá"}
        </button>
      </div>
    </div>
  );
}

// ── ReviewItem ────────────────────────────────────────────────────────────────
function ReviewItem({ review }) {
  return (
    <div className="flex gap-3 py-4 border-b border-slate-100 last:border-0">
      <div className="w-9 h-9 rounded-full bg-violet-100 flex items-center justify-center flex-shrink-0">
        <User size={16} className="text-violet-500" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-base font-bold text-slate-800">
            {review.user?.displayName || review.user?.username || "Người dùng"}
          </p>
          <span className="text-base text-slate-400">{formatDate(review.createdAt)}</span>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-green-50 text-green-600 border border-green-100">
            Đã mua hàng
          </span>
        </div>
        <StarRow value={review.rating} size={12} />
        {review.content && (
          <p className="mt-1.5 text-base text-slate-600 leading-relaxed">{review.content}</p>
        )}
      </div>
    </div>
  );
}

// ── ProductReviews ────────────────────────────────────────────────────────────
const ProductReviews = ({
  productId,
  avgRating = 0,
  reviewCount = 0,
  reviews = [],
  reviewTotal = 0,
  reviewLoading = false,
  onLoadMore,
  reviewPage,
  isLoggedIn,
}) => {
  const hasMore = reviews.length < reviewTotal;

  // Check if current user can review this product
  const [reviewStatus, setReviewStatus] = useState({
    checked: false,
    canReview: false,
    hasPurchased: false,
    hasReviewed: false,
  });

  useEffect(() => {
    if (!isLoggedIn || !productId) {
      setReviewStatus({ checked: true, canReview: false, hasPurchased: false, hasReviewed: false });
      return;
    }
    reviewService
      .canReview(productId)
      .then((data) => setReviewStatus({ checked: true, ...data }))
      .catch(() => setReviewStatus({ checked: true, canReview: false, hasPurchased: false, hasReviewed: false }));
  }, [isLoggedIn, productId]);

  const renderReviewCTA = () => {
    if (!isLoggedIn) {
      return (
        <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-center">
          <p className="text-base text-slate-500">
            <a href="/signin" className="text-violet-600 font-semibold">Đăng nhập</a>{" "}
            để viết đánh giá
          </p>
        </div>
      );
    }

    if (!reviewStatus.checked) {
      // Loading state
      return (
        <div className="rounded-2xl border border-slate-100 p-4 animate-pulse bg-slate-50 h-16" />
      );
    }

    if (reviewStatus.hasReviewed) {
      return (
        <div className="rounded-2xl border border-green-100 bg-green-50 px-5 py-4 flex items-center gap-3">
          <CheckCircle size={18} className="text-green-500 flex-shrink-0" />
          <p className="text-base font-semibold text-green-700">Bạn đã đánh giá sản phẩm này. Cảm ơn bạn!</p>
        </div>
      );
    }

    if (reviewStatus.hasPurchased && reviewStatus.canReview) {
      return <ReviewForm productId={productId} onSubmitted={() => {
        setReviewStatus((s) => ({ ...s, canReview: false, hasReviewed: true }));
      }} />;
    }

    // Not purchased or order not delivered yet
    return (
      <div className="rounded-2xl border border-slate-100 bg-slate-50 px-5 py-4 flex items-start gap-3">
        <ShoppingBag size={18} className="text-slate-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-base font-semibold text-slate-600">Chỉ khách hàng đã mua hàng mới có thể đánh giá</p>
          <p className="text-base text-slate-400 mt-0.5">Mua sản phẩm và nhận hàng để chia sẻ trải nghiệm của bạn</p>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Summary */}
      <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100">
        <div className="text-center flex-shrink-0">
          <p className="text-4xl font-black text-slate-900">
            {avgRating > 0 ? avgRating.toFixed(1) : "0"}
          </p>
          <StarRow value={Math.round(avgRating)} size={14} />
          <p className="text-base text-slate-400 mt-1">{reviewCount} đánh giá</p>
        </div>
      </div>

      {/* CTA block */}
      {renderReviewCTA()}

      {/* Review list */}
      <div>
        {reviews.length === 0 && !reviewLoading && (
          <p className="text-base text-slate-400 text-center py-6">
            Chưa có đánh giá nào. Hãy là người đầu tiên!
          </p>
        )}
        {reviews.map((r) => (
          <ReviewItem key={r._id} review={r} />
        ))}
        {reviewLoading && (
          <div className="flex justify-center py-4">
            <div className="w-5 h-5 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        {hasMore && !reviewLoading && (
          <button
            onClick={onLoadMore}
            className="w-full flex items-center justify-center gap-1 py-3 text-base font-semibold text-violet-600 hover:text-violet-800 transition-colors cursor-pointer"
          >
            Xem thêm <ChevronDown size={15} />
          </button>
        )}
      </div>
    </div>
  );
};

export default ProductReviews;
