import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Coupon from "../models/Coupon.js";
import Cart from "../models/Cart.js";
import { sendOrderConfirmationEmail, sendOrderStatusEmail } from "../libs/email.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { paginate } from "../utils/paginate.js";
import { calcFinalPrice } from "../utils/couponPrice.js";
import { getActiveCouponMap } from "../utils/couponMap.js";
import { VN_OFFSET_MS, startOfDayVN, parseDateVN, parseFlexDate } from "../utils/dateVN.js";
import { REVENUE_EXCLUDE_STATUSES } from "../utils/orderStatus.js";
import { notifyAdminsNewOrder, notifyOrderStatus, notifyAdminsCancelRequest } from "../libs/socket.js";

// Hoàn trả lại số lượng hàng vào kho cho các biến thể sản phẩm khi đơn hàng bị hủy hoặc quá hạn thanh toán
async function restoreStock(items) {
  await Promise.all(
    items.map((item) =>
      Product.updateOne(
        { _id: item.product, "variants._id": item.variantId },
        { $inc: { "variants.$.stock": item.quantity } }
      )
    )
  );
}

// Tự động quét và hủy bỏ các đơn hàng thanh toán qua cổng VNPay đã quá hạn 30 phút mà chưa hoàn tất
export const cancelUnpaidVnpayOrders = asyncHandler(async (req, res) => {
  const cutoff = new Date(Date.now() - 30 * 60 * 1000);
  const staleOrders = await Order.find({
    paymentMethod: "vnpay",
    paymentStatus: "pending",
    status:        "pending",
    createdAt:     { $lt: cutoff },
  });

  if (!staleOrders.length) {
    return res.json({ message: "Không có đơn VNPay hết hạn", cancelled: 0 });
  }

  await Order.updateMany(
    { _id: { $in: staleOrders.map((o) => o._id) } },
    { status: "cancelled", cancelReason: "Hết thời gian thanh toán VNPay", cancelledAt: new Date() }
  );

  return res.json({ message: `Đã huỷ ${staleOrders.length} đơn VNPay hết hạn`, cancelled: staleOrders.length });
});

// Tính toán số tiền được giảm trừ dựa trên loại mã giảm giá và tổng giá trị tạm tính của đơn hàng
function calcDiscount(coupon, subtotal) {
  if (!coupon) return 0;
  let discount = coupon.type === "percent"
    ? (subtotal * coupon.value) / 100
    : coupon.value;
  if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  return Math.min(discount, subtotal);
}

// Chuẩn hóa và tính điểm tổng hợp dựa trên số lượng bán, doanh thu, đánh giá để xếp hạng sản phẩm nổi bật
function calcFeaturedScores(productSales, productDetails) {
  if (!productSales.length) return [];

  const maxQty     = Math.max(...productSales.map(p => p.totalQty), 1);
  const maxRevenue = Math.max(...productSales.map(p => p.totalRevenue), 1);
  const maxReviews = Math.max(...productDetails.map(p => p.reviewCount ?? 0), 1);

  return productSales.map(sale => {
    const detail      = productDetails.find(d => d._id.toString() === sale._id?.toString());
    const avgRating   = detail?.avgRating   ?? 0;
    const reviewCount = detail?.reviewCount ?? 0;

    const qtyNorm    = (sale.totalQty     / maxQty)     * 100;
    const revNorm    = (sale.totalRevenue / maxRevenue)  * 100;
    const ratingNorm = avgRating * 20;
    const reviewNorm = (reviewCount / maxReviews)        * 100;

    const featuredScore = (
      qtyNorm    * 0.40 +
      revNorm    * 0.30 +
      ratingNorm * 0.20 +
      reviewNorm * 0.10
    );

    return {
      ...sale,
      avgRating,
      reviewCount,
      featuredScore: Math.round(featuredScore * 100) / 100,
      scoreBreakdown: {
        qty:    Math.round(qtyNorm    * 0.40 * 100) / 100,
        rev:    Math.round(revNorm    * 0.30 * 100) / 100,
        rating: Math.round(ratingNorm * 0.20 * 100) / 100,
        review: Math.round(reviewNorm * 0.10 * 100) / 100,
      },
    };
  });
}

// Xác định mốc thời gian bắt đầu và kết thúc dựa trên các tùy chọn khoảng thời gian được cung cấp
function buildDateRange(period, fromQ, toQ) {
  const now = new Date();

  if (period === "today") {
    const start = startOfDayVN(now);
    return { from: start, to: now };
  }
  if (period === "all") {
    return { from: null, to: null };
  }
  if (period === "custom" && fromQ && toQ) {
    return { from: parseDateVN(fromQ, false), to: parseDateVN(toQ, true) };
  }

  const startOfToday = startOfDayVN(now);
  const periodMap = {
    "7d":    () => new Date(startOfToday.getTime() - 7  * 24 * 60 * 60 * 1000),
    "30d":   () => new Date(startOfToday.getTime() - 30 * 24 * 60 * 60 * 1000),
    "year":  () => {
      const vnNow = new Date(now.getTime() + VN_OFFSET_MS);
      return new Date(Date.UTC(vnNow.getUTCFullYear(), 0, 1) - VN_OFFSET_MS);
    },
    "month": () => {
      const vnNow = new Date(now.getTime() + VN_OFFSET_MS);
      return new Date(Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), 1) - VN_OFFSET_MS);
    },
  };
  const from = (periodMap[period] || periodMap["30d"])();
  return { from, to: now };
}

// Giảm trừ số lượng sản phẩm trong kho của các biến thể tương ứng khi đơn hàng được tạo thành công
async function deductStock(items) {
  await Promise.all(
    items.map((item) =>
      Product.updateOne(
        { _id: item.product, "variants._id": item.variantId },
        { $inc: { "variants.$.stock": -item.quantity } }
      )
    )
  );
}

// Kiểm tra số lượng tồn kho, áp dụng mã giảm giá riêng của từng sản phẩm và thiết lập danh sách mặt hàng hợp lệ
async function validateAndBuildItems(items) {
  let subtotal = 0;
  const validatedItems = [];

  const productIds = items.map((i) => i.product);
  const couponMap = await getActiveCouponMap(productIds);

  for (const item of items) {
    const product = await Product.findById(item.product);
    if (!product) throw Object.assign(new Error("Sản phẩm không tồn tại"), { status: 404 });

    const variant = product.variants.id(item.variantId);
    if (!variant) throw Object.assign(new Error("Biến thể không tồn tại"), { status: 404 });
    if (variant.stock < item.quantity) {
      throw Object.assign(
        new Error(`"${product.name}" (${variant.color} ${variant.storage}) chỉ còn ${variant.stock} sản phẩm`),
        { status: 400 }
      );
    }

    const activeCoupons = couponMap[product._id.toString()] || [];
    const finalPrice    = calcFinalPrice(variant.price, activeCoupons);

    subtotal += finalPrice * item.quantity;
    validatedItems.push({
      product:     product._id,
      variantId:   variant._id,
      name:         product.name,
      slug:         product.slug,
      thumbnail:   product.thumbnail,
      color:       variant.color,
      storage:     variant.storage,
      price:       finalPrice,
      strikePrice: activeCoupons.length ? variant.price : undefined,
      quantity:    item.quantity,
    });
  }

  return { validatedItems, subtotal };
}

// Tiếp nhận thông tin, kiểm tra tính hợp lệ của kho hàng cùng mã giảm giá để khởi tạo đơn đặt hàng mới trong hệ thống
export const createOrder = asyncHandler(async (req, res) => {
  const {
    items, shippingAddress, shippingFee = 0, shippingProvider, estimatedDelivery,
    couponCode, paymentMethod, note,
  } = req.body;

  if (!items?.length)                     return res.status(400).json({ message: "Giỏ hàng trống" });
  if (!shippingAddress || !paymentMethod) return res.status(400).json({ message: "Thiếu thông tin" });

  let validatedItems, subtotal;
  try {
    ({ validatedItems, subtotal } = await validateAndBuildItems(items));
  } catch (err) {
    return res.status(err.status || 400).json({ message: err.message });
  }

  let appliedCoupon = null;
  if (couponCode) {
    const coupon = await Coupon.findOne({ code: couponCode.toUpperCase(), isActive: true });
    if (coupon) {
      const now = new Date();
      if (!(coupon.startDate && coupon.startDate > now) && !(coupon.expiresAt && coupon.expiresAt <= now)) {
        appliedCoupon = coupon;
      }
    }
  }
  const discount = calcDiscount(appliedCoupon, subtotal);
  const total    = subtotal - discount + shippingFee;

  const order = await Order.create({
    user: req.user._id,
    items: validatedItems,
    shippingAddress, shippingFee, shippingProvider, estimatedDelivery,
    subtotal, discount, total,
    couponCode: appliedCoupon?.code,
    coupon:     appliedCoupon?._id,
    paymentMethod, note,
    paymentStatus: paymentMethod === "cod" ? "pending" : "pending",
    status:        paymentMethod === "cod" ? "pending"  : "pending",
  });

  if (paymentMethod === "cod") {
    await deductStock(validatedItems);

    if (appliedCoupon) {
      await Coupon.findByIdAndUpdate(appliedCoupon._id, {
        $inc: { usedCount: 1 },
        $push: { usedBy: req.user._id },
      });
    }

    await Cart.findOneAndUpdate({ user: req.user._id }, { items: [] });

    await order.populate("user", "displayName email");
    sendOrderConfirmationEmail({ to: req.user.email, order, user: req.user }).catch((e) =>
      console.error("Lỗi gửi email xác nhận:", e)
    );

    notifyAdminsNewOrder({
      io: req.app.locals.io,
      orderCode: order.orderCode,
      orderId: order._id,
      customerName: req.user.displayName,
    }).catch(console.error);

    return res.status(201).json({ message: "Đặt hàng thành công!", order, paymentUrl: null });
  }

  await order.populate("user", "displayName email");

  return res.status(201).json({
    message: "Đơn hàng đã được tạo, vui lòng hoàn tất thanh toán VNPay.",
    order,
    paymentUrl: null,
  });
});

// Lấy danh sách lịch sử đơn hàng của chính người dùng đang đăng nhập có phân trang và bộ lọc trạng thái
export const getMyOrders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, status } = req.query;
  const filter = { user: req.user._id };
  if (status) filter.status = status;

  const { docs: orders, total, totalPages } = await paginate(Order, filter, { page, limit });
  return res.json({ orders, total, page: Number(page), totalPages });
});

// Tìm kiếm và hiển thị thông tin chi tiết một đơn hàng cụ thể thuộc sở hữu của người dùng hiện tại theo ID
export const getMyOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) return res.status(404).json({ message: "Không tìm thấy đơn hàng" });

  const needsSlug = order.items.some((item) => !item.slug && item.product);
  if (needsSlug) {
    const Product = (await import("../models/Product.js")).default;
    const productIds = order.items.filter((i) => !i.slug && i.product).map((i) => i.product);
    const products = await Product.find({ _id: { $in: productIds } }).select("_id slug");
    const slugMap = {};
    products.forEach((p) => { slugMap[p._id.toString()] = p.slug; });
    order.items.forEach((item) => {
      if (!item.slug && item.product) {
        item.slug = slugMap[item.product.toString()] || "";
      }
    });
  }

  return res.json(order);
});

// Tiếp nhận yêu cầu xin hủy đơn hàng từ phía khách hàng và gửi thông báo thời gian thực tới quản trị viên
export const cancelMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) return res.status(404).json({ message: "Không tìm thấy đơn hàng" });

  if (order.status !== "pending") {
    return res.status(400).json({ message: "Không thể yêu cầu hủy đơn ở trạng thái này" });
  }
  if (order.status === "cancel_requested") {
    return res.status(400).json({ message: "Đơn hàng đã có yêu cầu hủy, vui lòng chờ admin xử lý" });
  }

  order.status              = "cancel_requested";
  order.cancelRequestReason = req.body.reason || "Khách hàng yêu cầu hủy";
  order.cancelRequestedAt   = new Date();
  await order.save();

  notifyAdminsCancelRequest({
    io: req.app.locals.io,
    orderCode: order.orderCode,
    orderId: order._id,
    customerName: req.user.displayName,
  }).catch(console.error);

  return res.json({ message: "Yêu cầu hủy đơn đã được gửi, vui lòng chờ admin xác nhận", order });
});

// Phê duyệt yêu cầu hủy đơn từ khách hàng, chuyển trạng thái đơn sang đã hủy và hoàn lại số lượng sản phẩm vào kho
export const approveCancelOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate("user", "displayName email");
  if (!order) return res.status(404).json({ message: "Không tìm thấy đơn hàng" });

  if (order.status !== "cancel_requested") {
    return res.status(400).json({ message: "Đơn hàng không có yêu cầu hủy đang chờ xử lý" });
  }

  order.status       = "cancelled";
  order.cancelReason = order.cancelRequestReason || "Admin đã duyệt hủy";
  order.cancelledAt  = new Date();
  await order.save();

  if (order.paymentMethod === "cod") await restoreStock(order.items);

  sendOrderStatusEmail({ to: order.user.email, order }).catch((e) =>
    console.error("Lỗi gửi email trạng thái:", e)
  );

  return res.json({ message: "Đã duyệt hủy đơn thành công", order });
});

// Từ chối yêu cầu xin hủy đơn của khách hàng và đưa trạng thái đơn hàng quay trở về trạng thái chờ xử lý ban đầu
export const rejectCancelOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate("user", "displayName email");
  if (!order) return res.status(404).json({ message: "Không tìm thấy đơn hàng" });

  if (order.status !== "cancel_requested") {
    return res.status(400).json({ message: "Đơn hàng không có yêu cầu hủy đang chờ xử lý" });
  }

  order.status              = "pending";
  order.cancelRequestReason = undefined;
  order.cancelRequestedAt   = undefined;
  await order.save();

  return res.json({ message: "Đã từ chối yêu cầu hủy đơn", order });
});

// Truy xuất toàn bộ danh sách đơn hàng trong hệ thống dành cho giao diện quản trị có tích hợp bộ lọc phức tạp và tìm kiếm
export const getAdminOrders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, status, excludeStatus, from, to, search } = req.query;

  const filter = {};
  if (status) {
    filter.status = status;
  } else if (excludeStatus) {
    filter.status = { $nin: excludeStatus.split(",").map((s) => s.trim()) };
  }
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = parseFlexDate(from, false);
    if (to)   filter.createdAt.$lte = parseFlexDate(to, true);
  }
  if (search) filter.orderCode = { $regex: search, $options: "i" };

  const { docs: orders, total, totalPages } = await paginate(Order, filter, {
    page, limit,
    populate: [{ path: "user", select: "displayName email phone" }],
  });
  return res.json({ orders, total, page: Number(page), totalPages });
});

// Lấy thông tin chi tiết một đơn hàng bất kỳ trong hệ thống kèm thông tin định danh toàn diện của khách hàng cho Admin
export const getAdminOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate("user", "displayName email phone");
  if (!order) return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
  return res.json(order);
});

// Cập nhật trạng thái vận hành của đơn hàng, cập nhật trạng thái thanh toán tương ứng và gửi thông báo đến khách hàng
export const updateOrderStatus = asyncHandler(async (req, res) => {
  const VALID_STATUSES = ["pending", "confirmed", "shipping", "delivered", "cancelled"];
  const { status, cancelReason } = req.body;

  if (!VALID_STATUSES.includes(status)) return res.status(400).json({ message: "Trạng thái không hợp lệ" });

  const order = await Order.findById(req.params.id).populate("user", "displayName email");
  if (!order) return res.status(404).json({ message: "Không tìm thấy đơn hàng" });

  const prevStatus = order.status;
  order.status = status;

  const timestamps = {
    confirmed: "confirmedAt",
    shipping:  "shippedAt",
    delivered: "deliveredAt",
    cancelled: "cancelledAt",
  };
  if (timestamps[status]) order[timestamps[status]] = new Date();

  if (status === "delivered" && order.paymentMethod === "cod") {
    order.paymentStatus = "paid";
  }
  if (status === "cancelled") {
    order.cancelReason = cancelReason || "Admin huỷ";
    if (prevStatus !== "cancelled") await restoreStock(order.items);
  }

  await order.save();

  const statusLabels = {
    confirmed: "đã được xác nhận",
    shipping:  "đang được giao",
    delivered: "đã giao thành công",
    cancelled: "đã bị hủy",
  };
  if (statusLabels[status]) {
    notifyOrderStatus({
      io: req.app.locals.io,
      userId: order.user._id,
      orderId: order._id,
      orderCode: order.orderCode,
      type: "order_status",
      title: `Đơn hàng ${order.orderCode}`,
      body: `Đơn hàng của bạn ${statusLabels[status]}`,
    }).catch(console.error);
  }

  sendOrderStatusEmail({ to: order.user.email, order }).catch((e) =>
    console.error("Lỗi gửi email trạng thái:", e)
  );

  return res.json({ message: "Cập nhật trạng thái thành công", order });
});

// Tập hợp và tính toán các chỉ số thống kê tài chính như doanh thu biểu đồ, tổng số đơn, doanh số thương hiệu và sản phẩm
export const getRevenueStats = asyncHandler(async (req, res) => {
  const { period = "today", from: fromQ, to: toQ } = req.query;
  const { from, to } = buildDateRange(period, fromQ, toQ);

  const baseMatch = { status: { $nin: REVENUE_EXCLUDE_STATUSES } };
  if (from) {
    baseMatch.createdAt = { $gte: from };
    if (to) baseMatch.createdAt.$lte = to;
  }

  const byStatusMatch = {};
  if (from) {
    byStatusMatch.createdAt = { $gte: from };
    if (to) byStatusMatch.createdAt.$lte = to;
  }

  let dateGroupFormat = "%Y-%m-%d";
  if (from && to) {
    const diffDays = (to - from) / (1000 * 60 * 60 * 24);
    if (diffDays > 90) dateGroupFormat = "%Y-%m";
  }

  const todayStart = startOfDayVN();

  const [daily, summary, byStatus, productSales, todayStats, byBrand] = await Promise.all([
    period !== "today"
      ? Order.aggregate([
          { $match: baseMatch },
          { $group: {
            _id: { $dateToString: { format: dateGroupFormat, date: "$createdAt", timezone: "+07:00" } },
            revenue: { $sum: "$total" },
            orders:  { $sum: 1 },
          }},
          { $sort: { _id: 1 } },
          { $project: { date: "$_id", revenue: 1, orders: 1, _id: 0 } },
        ])
      : Promise.resolve([]),

    Order.aggregate([
      { $match: baseMatch },
      { $group: {
        _id: null,
        totalRevenue:  { $sum: "$total" },
        totalOrders:   { $sum: 1 },
        avgOrderValue: { $avg: "$total" },
      }},
    ]),

    Order.aggregate([
      { $match: byStatusMatch },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),

    Order.aggregate([
      { $match: baseMatch },
      { $unwind: "$items" },
      { $group: {
        _id:          "$items.product",
        name:         { $first: "$items.name" },
        thumbnail:    { $first: "$items.thumbnail" },
        totalQty:     { $sum: "$items.quantity" },
        totalRevenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
        variantSales: { $push: {
          color:   "$items.color",
          storage: "$items.storage",
          qty:     "$items.quantity",
          revenue: { $multiply: ["$items.price", "$items.quantity"] },
        }},
      }},
      { $sort: { totalQty: -1 } },
    ]),

    Order.aggregate([
      { $match: {
        createdAt: { $gte: todayStart },
        status:    { $nin: REVENUE_EXCLUDE_STATUSES },
      }},
      { $group: { _id: null, revenue: { $sum: "$total" }, orders: { $sum: 1 } } },
    ]),

    Order.aggregate([
      { $match: baseMatch },
      { $unwind: "$items" },
      { $lookup: {
          from: "products",
          localField: "items.product",
          foreignField: "_id",
          as: "prod",
      }},
      { $unwind: { path: "$prod", preserveNullAndEmptyArrays: false } },
      { $lookup: {
          from: "brands",
          localField: "prod.brand",
          foreignField: "_id",
          as: "brand",
      }},
      { $unwind: { path: "$brand", preserveNullAndEmptyArrays: true } },
      { $group: {
          _id:      { $ifNull: ["$brand._id", null] },
          name:     { $first: { $ifNull: ["$brand.name", "Không rõ"] } },
          logoUrl:  { $first: "$brand.logoUrl" },
          revenue:  { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
          qty:      { $sum: "$items.quantity" },
      }},
      { $sort: { revenue: -1 } },
    ]),
  ]);

  const mergeVariants = (arr = []) => {
    const map = {};
    for (const v of arr) {
      const key = `${v.color || ""}|${v.storage || ""}`;
      if (!map[key]) map[key] = { color: v.color || null, storage: v.storage || null, qty: 0, revenue: 0 };
      map[key].qty     += v.qty;
      map[key].revenue += v.revenue;
    }
    return Object.values(map).sort((a, b) => b.qty - a.qty);
  };

  const productSalesWithVariants = productSales.map(p => ({
    ...p,
    variantBreakdown: mergeVariants(p.variantSales),
  }));

  const productIds = productSales.map(p => p._id).filter(Boolean);
  const productDetails = productIds.length
    ? await Product.find({ _id: { $in: productIds } }, { avgRating: 1, reviewCount: 1 })
    : [];

  const scoredProducts   = calcFeaturedScores(productSalesWithVariants, productDetails);
  const featuredProducts = [...scoredProducts].sort((a, b) => b.featuredScore - a.featuredScore).slice(0, 10);
  const topProducts      = productSalesWithVariants.slice(0, 5);

  const salesMap = new Map(productSalesWithVariants.map(p => [String(p._id), p]));
  const allPublished = await Product.find({ status: "published" }, { name: 1, thumbnail: 1 }).lean();
  const allWithSales = allPublished.map(p => {
    const sale = salesMap.get(String(p._id));
    return sale
      ? sale
      : { _id: p._id, name: p.name, thumbnail: p.thumbnail, totalQty: 0, totalRevenue: 0, variantBreakdown: [] };
  });
  const bottomProducts = [...allWithSales].sort((a, b) => a.totalQty - b.totalQty).slice(0, 5);

  return res.json({
    period,
    dateRange: { from: from?.toISOString() ?? null, to: to?.toISOString() ?? null },
    daily,
    summary: summary[0] || { totalRevenue: 0, totalOrders: 0, avgOrderValue: 0 },
    todayStats: todayStats[0] || { revenue: 0, orders: 0 },
    byStatus,
    byBrand,
    topProducts,
    bottomProducts,
    featuredProducts,
  });
});

// Lấy danh sách phân trang các đơn hàng tạo ra doanh thu trong một khoảng thời gian được chỉ định rõ ràng
export const getRevenueDetail = asyncHandler(async (req, res) => {
  const { from, to, page = 1, limit = 50 } = req.query;
  if (!from || !to) return res.status(400).json({ message: "Thiếu from/to" });

  const fromDate = parseFlexDate(from, false);
  const toDate   = parseFlexDate(to,   true);

  const { docs: orders, total, totalPages } = await paginate(
    Order,
    {
      createdAt: { $gte: fromDate, $lte: toDate },
      status: { $nin: REVENUE_EXCLUDE_STATUSES },
    },
    {
      page, limit,
      populate: [{ path: "user", select: "displayName email" }],
      sort: { createdAt: -1 },
    }
  );

  return res.json({ orders, total, page: Number(page), totalPages });
});

// Phân tích lịch sử mua sắm trong vòng 6 tháng gần nhất để gợi ý danh sách sản phẩm cá nhân hóa phù hợp cho người dùng
export const getUserRecommendations = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

  const userOrders = await Order.find({
    user:   userId,
    status: { $in: ["delivered", "confirmed", "shipping"] },
    createdAt: { $gte: sixMonthsAgo },
  }).select("items");

  const boughtProductIds = new Set();
  let totalSpent = 0;
  let itemCount  = 0;

  for (const order of userOrders) {
    for (const item of order.items) {
      if (item.product) boughtProductIds.add(item.product.toString());
      totalSpent += item.price;
      itemCount++;
    }
  }

  const boughtBrands = new Set();
  if (boughtProductIds.size) {
    const boughtProds = await Product.find(
      { _id: { $in: [...boughtProductIds] } },
      { brand: 1 }
    );
    boughtProds.forEach(p => { if (p.brand) boughtBrands.add(p.brand.toString()); });
  }

  const avgPrice = itemCount > 0 ? totalSpent / itemCount : 0;
  const priceLow  = avgPrice * 0.60;
  const priceHigh = avgPrice * 1.40;

  if (!boughtBrands.size && avgPrice === 0) {
    const fallback = await Product.find({ status: "published" })
      .sort({ avgRating: -1, reviewCount: -1 })
      .limit(8)
      .select("name thumbnail avgRating reviewCount variants brand slug")
      .populate("brand", "name logo");
    return res.json({ recommendations: fallback, basis: "popular" });
  }

  const orConditions = [];
  if (boughtBrands.size) orConditions.push({ brand: { $in: [...boughtBrands] } });
  if (avgPrice > 0) orConditions.push({ "variants.price": { $gte: priceLow, $lte: priceHigh } });

  const candidates = await Product.find({
    _id: { $nin: [...boughtProductIds] },
    status: "published",
    $or: orConditions,
  })
    .limit(30)
    .select("name thumbnail avgRating reviewCount variants brand slug")
    .populate("brand", "name logo");

  const maxReviews = Math.max(...candidates.map(p => p.reviewCount ?? 0), 1);

  const scored = candidates.map(p => {
    const minPrice   = Math.min(...(p.variants?.map(v => v.price) ?? [0]));
    const inBrand    = p.brand && boughtBrands.has(p.brand._id?.toString());
    const inRange    = minPrice >= priceLow && minPrice <= priceHigh;

    const ratingNorm = (p.avgRating ?? 0) * 20;
    const reviewNorm = ((p.reviewCount ?? 0) / maxReviews) * 100;

    const recScore   = ratingNorm * 0.40 + reviewNorm * 0.20
                       + (inBrand ? 25 : 0) + (inRange ? 15 : 0);

    return { ...p.toObject(), _recScore: Math.round(recScore * 100) / 100 };
  }).sort((a, b) => b._recScore - a._recScore).slice(0, 8);

  return res.json({ recommendations: scored, basis: "behaviour" });
});