import Review from "../models/Review.js";
import Product from "../models/Product.js";
import Order from "../models/Order.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { paginate } from "../utils/paginate.js";

// Tính toán lại điểm số đánh giá trung bình và tổng số lượng đánh giá đã được duyệt của một sản phẩm
async function recalcRating(productId) {
  const [stat] = await Review.aggregate([
    { $match: { product: productId, status: "approved" } },
    { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  await Product.findByIdAndUpdate(productId, {
    avgRating:   Math.round((stat?.avg ?? 0) * 10) / 10,
    reviewCount: stat?.count ?? 0,
  });
}

// Kiểm tra xem người dùng hiện tại đã từng mua và nhận thành công một sản phẩm cụ thể hay chưa
async function hasPurchasedProduct(userId, productId) {
  const order = await Order.findOne({
    user: userId,
    status: "delivered",
    "items.product": productId,
  });
  return !!order;
}

// Lấy danh sách các đánh giá đã được phê duyệt của một sản phẩm cụ thể hỗ trợ phân trang phục vụ phía Client
export const getReviews = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10 } = req.query;
  const filter = { product: req.params.productId, status: "approved" };

  const { docs: reviews, total, totalPages } = await paginate(Review, filter, {
    page, limit,
    populate: [{ path: "user", select: "displayName avatarUrl" }],
  });
  return res.json({ reviews, total, page: Number(page), totalPages });
});

// Kiểm tra và trả về điều kiện hợp lệ để người dùng có quyền gửi đánh giá cho một sản phẩm hay không
export const canReview = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const userId = req.user._id;

  const [purchased, existing] = await Promise.all([
    hasPurchasedProduct(userId, productId),
    Review.findOne({ product: productId, user: userId }),
  ]);

  return res.json({
    canReview: purchased && !existing,
    hasPurchased: purchased,
    hasReviewed: !!existing,
  });
});

// Tiếp nhận thông tin, kiểm tra điều kiện mua hàng và gửi một đánh giá mới cho sản phẩm ở trạng thái chờ duyệt
export const createReview = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { rating, content } = req.body;

  if (!rating) return res.status(400).json({ message: "Thiếu rating" });

  const [existing, product, purchased] = await Promise.all([
    Review.findOne({ product: productId, user: req.user._id }),
    Product.findById(productId),
    hasPurchasedProduct(req.user._id, productId),
  ]);

  if (existing)    return res.status(409).json({ message: "Bạn đã đánh giá sản phẩm này rồi" });
  if (!product)    return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
  if (!purchased)  return res.status(403).json({ message: "Bạn cần mua và nhận hàng sản phẩm này trước khi đánh giá" });

  const review = await Review.create({ product: productId, user: req.user._id, rating, content, status: "pending" });
  await review.populate("user", "displayName avatarUrl");
  return res.status(201).json({ message: "Đã gửi đánh giá, chờ duyệt", review });
});

// Tìm kiếm và xóa bỏ một đánh giá do chính người dùng hiện tại sở hữu, sau đó cập nhật lại điểm số sản phẩm
export const deleteMyReview = asyncHandler(async (req, res) => {
  const review = await Review.findOne({ _id: req.params.id, user: req.user._id });
  if (!review) return res.status(404).json({ message: "Không tìm thấy đánh giá" });
  const { product: productId } = review;
  await review.deleteOne();
  await recalcRating(productId);
  return res.sendStatus(204);
});

// Lấy toàn bộ danh sách đánh giá hệ thống có bộ lọc theo trạng thái và phân trang dành riêng cho Admin quản trị
export const getAdminReviews = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, status } = req.query;
  const filter = {};
  if (status) filter.status = status;

  const { docs: reviews, total, totalPages } = await paginate(Review, filter, {
    page, limit,
    populate: [
      { path: "user",    select: "displayName username avatarUrl" },
      { path: "product", select: "name slug thumbnail" },
    ],
  });
  return res.json({ reviews, total, page: Number(page), totalPages });
});

// Cập nhật trạng thái kiểm duyệt kèm ghi chú của Admin cho một bài đánh giá và cập nhật lại điểm số sản phẩm liên quan
export const updateReviewStatus = asyncHandler(async (req, res) => {
  const { status, adminNote } = req.body;
  if (!["approved", "hidden", "pending"].includes(status)) {
    return res.status(400).json({ message: "Trạng thái không hợp lệ" });
  }
  const review = await Review.findByIdAndUpdate(
    req.params.id, { status, adminNote }, { new: true }
  ).populate("user", "displayName").populate("product", "name");

  if (!review) return res.status(404).json({ message: "Không tìm thấy đánh giá" });
  await recalcRating(review.product._id);
  return res.json({ message: "Cập nhật thành công", review });
});