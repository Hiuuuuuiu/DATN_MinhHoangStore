import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { calcFinalPrice } from "../utils/couponPrice.js";
import { getActiveCouponMap } from "../utils/couponMap.js";

// Lấy thông tin chi tiết các sản phẩm trong giỏ hàng của người dùng kèm giá bán sau khi áp mã giảm giá và số lượng tồn kho thực tế
export const getCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }).lean();
  if (!cart) return res.json({ items: [] });

  const productIds = [...new Set(cart.items.map((i) => i.product.toString()))];
  const couponMap   = await getActiveCouponMap(productIds);

  const products = await Product.find(
    { _id: { $in: productIds } },
    { slug: 1, originType: 1, "variants._id": 1, "variants.stock": 1 }
  ).lean();

  const slugMap       = {};
  const originTypeMap = {};
  const stockMap = {};
  products.forEach((p) => {
    slugMap[p._id.toString()]       = p.slug;
    originTypeMap[p._id.toString()] = p.originType || "";
    (p.variants || []).forEach((v) => {
      stockMap[String(v._id)] = v.stock;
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

    const variantKey = String(item.variantId);
    const realStock  = stockMap.hasOwnProperty(variantKey)
      ? stockMap[variantKey]
      : null;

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

// Thêm mới sản phẩm kèm biến thể lựa chọn vào giỏ hàng hoặc tăng số lượng nếu sản phẩm đã tồn tại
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

// Cập nhật số lượng của một sản phẩm trong giỏ hàng và xóa sản phẩm đó nếu số lượng cập nhật nhỏ hơn hoặc bằng không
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

// Loại bỏ hoàn toàn một sản phẩm cụ thể theo biến thể được chọn ra khỏi giỏ hàng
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

// Xóa bỏ tất cả các mặt hàng hiện có để đưa danh sách sản phẩm trong giỏ hàng về rỗng
export const clearCart = asyncHandler(async (req, res) => {
  await Cart.findOneAndUpdate({ user: req.user._id }, { items: [] });
  return res.json({ message: "Đã xoá toàn bộ giỏ hàng" });
});