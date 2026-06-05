import { useState, useEffect } from "react";
import { productService } from "@/services/productService";
import { reviewService } from "@/services/reviewService";
import api from "@/lib/axios";

/**
 * useProductDetail – fetch tất cả data cần thiết cho trang ProductDetail.
 * Tách hook riêng để page component gọn hơn.
 */
export function useProductDetail(slug) {
  const [product,      setProduct]      = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState(null);

  const [reviews,      setReviews]      = useState([]);
  const [reviewTotal,  setReviewTotal]  = useState(0);
  const [reviewPage,   setReviewPage]   = useState(1);
  const [reviewLoading,setReviewLoading]= useState(false);

  const [related,      setRelated]      = useState([]);
  const [relatedLoading,setRelatedLoading] = useState(false);

  // ── Fetch product ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!slug) return;
    // Reset toàn bộ state khi slug thay đổi (quan trọng cho related products navigation)
    setProduct(null);
    setLoading(true);
    setError(null);
    setReviews([]);
    setReviewPage(1);
    setReviewTotal(0);
    setRelated([]);

    productService
      .getBySlug(slug)
      .then((data) => {
        setProduct(data);
      })
      .catch(() => setError("Không tìm thấy sản phẩm"))
      .finally(() => setLoading(false));
  }, [slug]);

  // ── Fetch reviews (phân trang) ────────────────────────────────────────────
  useEffect(() => {
    if (!product?._id) return;
    setReviewLoading(true);
    reviewService
      .getByProduct(product._id, { page: reviewPage, limit: 5, status: "approved" })
      .then((data) => {
        setReviews((prev) =>
          reviewPage === 1 ? (data.reviews || []) : [...prev, ...(data.reviews || [])]
        );
        setReviewTotal(data.total || 0);
      })
      .catch(() => {})
      .finally(() => setReviewLoading(false));
  }, [product?._id, reviewPage]);

  // ── Fetch related (cùng brand, lọc chính nó) ─────────────────────────────
  // Dùng cả product._id và brand._id làm dependency để refetch đúng khi đổi sản phẩm
  useEffect(() => {
    if (!product?.brand?._id || !product?._id) return;
    setRelatedLoading(true);
    const currentProductId = product._id;
    api
      .get("/products", {
        params: {
          brand: product.brand.slug,
          limit: 12,
          status: "published",
        },
      })
      .then((r) => {
        const list = (r.data.products || []).filter((p) => p._id !== currentProductId);
        setRelated(list.slice(0, 8));
      })
      .catch(() => setRelated([]))
      .finally(() => setRelatedLoading(false));
  }, [product?._id, product?.brand?._id]);

  const loadMoreReviews = () => setReviewPage((p) => p + 1);

  return {
    product, loading, error,
    reviews, reviewTotal, reviewLoading, loadMoreReviews, reviewPage,
    related, relatedLoading,
  };
}
