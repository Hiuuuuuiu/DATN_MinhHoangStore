import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { calcFinalPrice } from "../utils/couponPrice.js";
import { getActiveCouponMap } from "../utils/couponMap.js";

// ─── GET /api/cart ────────────────────────────────────────────────────────────
export const getCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }).lean();
  if (!cart) return res.json({ items: [] });

  // Lấy coupon active cho tất cả product trong giỏ
  const productIds = [...new Set(cart.items.map((i) => i.product.toString()))];
  const couponMap  = await getActiveCouponMap(productIds);

  // Lấy stock thực tế + slug + originType từ DB
  const products = await Product.find(
    { _id: { $in: productIds } },
    { slug: 1, originType: 1, "variants._id": 1, "variants.stock": 1 }
  ).lean();

  // Map: productId (string) → slug / originType
  const slugMap       = {};
  const originTypeMap = {};
  // Map: variantId (string) → stock — build với cả _id.toString() để chắc chắn
  const stockMap = {};
  products.forEach((p) => {
    slugMap[p._id.toString()]       = p.slug;
    originTypeMap[p._id.toString()] = p.originType || "";
    (p.variants || []).forEach((v) => {
      stockMap[String(v._id)] = v.stock; // luôn là số, kể cả 0
    });
  });

  const items = cart.items.map((item) => {
    const basePrice     = item.snapshot?.price        || 0;
    const comparePrice  = item.snapshot?.comparePrice || 0;
    const activeCoupons = couponMap[item.product?.toString()] || [];

    const finalPrice = activeCoupons.length
      ? calcFinalPrice(basePrice, activeCoupons)
      : basePrice;

    const strikePrice = activeCoupons.length && finalPrice < basePrice
      ? basePrice
      : (comparePrice > basePrice ? comparePrice : null);

    // Lấy stock thực tế — dùng String() cho cả 2 phía để tránh ObjectId vs string mismatch
    const variantKey = String(item.variantId);
    const realStock  = stockMap.hasOwnProperty(variantKey)
      ? stockMap[variantKey]   // số chính xác từ DB, kể cả 0
      : null;                  // variant bị xóa khỏi product

    // Nếu variant không còn tồn tại trong DB → coi như hết hàng (maxStock = 0)
    const maxStock = realStock !== null ? realStock : 0;

    return {
      productId:    item.product,
      variantId:    item.variantId,
      name:         item.snapshot?.name      || "",
      thumbnail:    item.snapshot?.thumbnail || "",
      storage:      item.snapshot?.storage   || "",
      variantLabel: [item.snapshot?.color, item.snapshot?.storage].filter(Boolean).join(" / "),
      originType:   originTypeMap[item.product?.toString()] || item.snapshot?.originType || "",
      price:        finalPrice,
      basePrice,
      comparePrice,
      strikePrice,
      activeCoupons,
      slug:         slugMap[item.product?.toString()] || item.snapshot?.slug || "",
      maxStock,
      quantity:     item.quantity,
    };
  });

  return res.json({ items });
});

// ─── POST /api/cart/add ───────────────────────────────────────────────────────
export const addToCart = asyncHandler(async (req, res) => {
  const { productId, variantId, quantity = 1 } = req.body;

  if (!productId || !variantId) {
    return res.status(400).json({ message: "Thiếu productId hoặc variantId" });
  }

  const product = await Product.findById(productId);
  if (!product) return res.status(404).json({ message: "Sản phẩm không tồn tại" });

  const variant = product.variants.id(variantId);
  if (!variant) return res.status(404).json({ message: "Biến thể không tồn tại" });

  if (variant.stock < quantity) {
    return res.status(400).json({ message: "Sản phẩm không đủ hàng" });
  }

  let cart = await Cart.findOne({ user: req.user._id });

  if (!cart) {
    cart = await Cart.create({ user: req.user._id, items: [] });
  }

  // Nếu đã có item với cùng product+variant thì tăng số lượng
  const existing = cart.items.find(
    (i) => i.product.toString() === productId && i.variantId.toString() === variantId
  );

  if (existing) {
    const newQty = existing.quantity + quantity;
    if (variant.stock < newQty) {
      return res.status(400).json({ message: "Sản phẩm không đủ hàng" });
    }
    existing.quantity = newQty;
  } else {
    cart.items.push({
      product: productId,
      variantId,
      quantity,
      snapshot: {
        name:         product.name,
        slug:         product.slug,
        thumbnail:    product.thumbnail,
        color:        variant.color,
        storage:      variant.storage,
        price:        variant.price,
        comparePrice: variant.comparePrice || 0,
        maxStock:     variant.stock,
        originType:   product.originType,
      },
    });
  }

  await cart.save();
  return res.json({ message: "Đã thêm vào giỏ hàng", itemCount: cart.items.length });
});

// ─── PUT /api/cart/update ─────────────────────────────────────────────────────
export const updateCart = asyncHandler(async (req, res) => {
  const { productId, variantId, quantity } = req.body;

  if (!productId || !variantId || quantity == null) {
    return res.status(400).json({ message: "Thiếu thông tin" });
  }

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) return res.status(404).json({ message: "Giỏ hàng không tồn tại" });

  const item = cart.items.find(
    (i) => i.product.toString() === productId && i.variantId.toString() === variantId
  );

  if (!item) return res.status(404).json({ message: "Sản phẩm không có trong giỏ" });

  if (quantity <= 0) {
    cart.items = cart.items.filter(
      (i) => !(i.product.toString() === productId && i.variantId.toString() === variantId)
    );
  } else {
    // Kiểm tra tồn kho
    const product = await Product.findById(productId);
    const variant = product?.variants.id(variantId);
    if (variant && variant.stock < quantity) {
      return res.status(400).json({ message: "Sản phẩm không đủ hàng" });
    }
    item.quantity = quantity;
  }

  await cart.save();
  return res.json({ message: "Đã cập nhật giỏ hàng" });
});

// ─── DELETE /api/cart/remove ──────────────────────────────────────────────────
export const removeFromCart = asyncHandler(async (req, res) => {
  const { productId, variantId } = req.body;

  if (!productId || !variantId) {
    return res.status(400).json({ message: "Thiếu productId hoặc variantId" });
  }

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) return res.status(404).json({ message: "Giỏ hàng không tồn tại" });

  cart.items = cart.items.filter(
    (i) => !(i.product.toString() === productId && i.variantId.toString() === variantId)
  );

  await cart.save();
  return res.json({ message: "Đã xoá khỏi giỏ hàng" });
});

// ─── DELETE /api/cart/clear ───────────────────────────────────────────────────
export const clearCart = asyncHandler(async (req, res) => {
  await Cart.findOneAndUpdate({ user: req.user._id }, { items: [] });
  return res.json({ message: "Đã xoá toàn bộ giỏ hàng" });
});
