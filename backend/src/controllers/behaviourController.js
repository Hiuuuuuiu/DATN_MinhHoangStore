import UserBehaviour from "../models/UserBehaviour.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Cart from "../models/Cart.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getActiveCouponMap } from "../utils/couponMap.js";

// ── attachCoupons helper ──────────────────────────────────────────────────────
async function attachCoupons(products) {
  if (!products.length) return products;
  const ids = products.map((p) => p._id ?? p.id);
  const map = await getActiveCouponMap(ids);
  return products.map((p) => {
    const key = (p._id ?? p.id).toString();
    const activeCoupons = map[key] || [];
    if (typeof p.toObject === "function") return { ...p.toObject(), activeCoupons };
    return { ...p, activeCoupons };
  });
}

// ─── Track event ──────────────────────────────────────────────────────────────
// POST /api/behaviour/track
// Body: { productId, eventType: "view"|"cart", variantId?, meta? }
export const trackEvent = asyncHandler(async (req, res) => {
  const { productId, eventType, variantId, meta } = req.body;

  if (!productId || !productId.match(/^[a-f\d]{24}$/i) || !["view", "cart"].includes(eventType)) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  // Fetch product snapshot (fail silently if product gone)
  const product = await Product.findById(productId, "name brand thumbnail variants").lean();
  const snapshot = product ? {
    name:      product.name,
    brand:     product.brand,
    thumbnail: product.thumbnail,
    minPrice:  product.variants?.length
      ? Math.min(...product.variants.map(v => v.price))
      : 0,
  } : {};

  // For "view" events: deduplicate within 30 min to avoid spam on page reload
  if (eventType === "view") {
    const cutoff = new Date(Date.now() - 30 * 60 * 1000);
    const recent = await UserBehaviour.exists({
      user: req.user._id,
      product: productId,
      eventType: "view",
      createdAt: { $gte: cutoff },
    });
    if (recent) return res.json({ ok: true, skipped: true });
  }

  await UserBehaviour.create({
    user:     req.user._id,
    product:  productId,
    eventType,
    productSnapshot: snapshot,
    variantId,
    meta,
  });

  return res.json({ ok: true });
});

// ─── Has activity check ───────────────────────────────────────────────────────
// GET /api/behaviour/has-activity
export const hasActivity = asyncHandler(async (req, res) => {
  const exists = await UserBehaviour.exists({ user: req.user._id });
  return res.json({ hasActivity: !!exists });
});

//
export const getRecommendations = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const since  = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000); // 90 days

  // ── 1. Collect all signals ──────────────────────────────────────────────
  const [behaviourEvents, cartDoc, purchasedOrders] = await Promise.all([
    UserBehaviour.find({ user: userId, createdAt: { $gte: since } })
      .select("product eventType productSnapshot createdAt")
      .sort({ createdAt: -1 })
      .lean(),

    Cart.findOne({ user: userId }).select("items").lean(),

    Order.find({
      user:   userId,
      status: { $in: ["confirmed", "shipping", "delivered"] },
      createdAt: { $gte: since },
    }).select("items").lean(),
  ]);

  // ── 2. Build signal map ─────────────────────────────────────────────────
  const productSignals = new Map();
  const now = Date.now();

  const EVENT_WEIGHT = { purchase: 5, cart: 3, view: 1 };

  const addSignal = (productId, eventType, snapshot, createdAt) => {
    const pid = productId.toString();
    if (!productSignals.has(pid)) {
      productSignals.set(pid, { score: 0, brand: null, minPrice: 0, events: new Set() });
    }
    const sig = productSignals.get(pid);

    const ageDays  = (now - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24);
    const decay    = Math.max(0.2, 1 - ageDays / 90);
    sig.score     += (EVENT_WEIGHT[eventType] || 1) * decay;

    if (snapshot?.brand) sig.brand    = snapshot.brand.toString();
    if (snapshot?.minPrice) sig.minPrice = snapshot.minPrice;
    sig.events.add(eventType);
  };

  behaviourEvents.forEach(e => addSignal(e.product, e.eventType, e.productSnapshot, e.createdAt));

  cartDoc?.items?.forEach(item => {
    addSignal(item.product, "cart", item.snapshot
      ? { name: item.snapshot.name, thumbnail: item.snapshot.thumbnail, minPrice: item.snapshot.price }
      : {}, new Date());
  });

  purchasedOrders.forEach(order => {
    order.items.forEach(item => {
      addSignal(item.product, "purchase", {
        name: item.name, thumbnail: item.thumbnail, minPrice: item.price,
      }, order.createdAt || new Date());
    });
  });

  // ── 3. Build user profile ───────────────────────────────────────────────
  const purchasedProductIds = new Set(
    purchasedOrders.flatMap(o => o.items.map(i => i.product?.toString()))
  );
  const cartProductIds = new Set(
    cartDoc?.items?.map(i => i.product?.toString()) || []
  );

  const brandScoreMap = new Map();
  let priceSum = 0, priceCount = 0;

  for (const [, sig] of productSignals) {
    if (sig.brand) {
      brandScoreMap.set(sig.brand, (brandScoreMap.get(sig.brand) || 0) + sig.score);
    }
    if (sig.minPrice > 0) {
      priceSum   += sig.minPrice * sig.score;
      priceCount += sig.score;
    }
  }

  const preferredBrands = [...brandScoreMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id]) => id);

  const avgPrice  = priceCount > 0 ? priceSum / priceCount : 0;
  const priceLow  = avgPrice * 0.55;
  const priceHigh = avgPrice * 1.55;

  // If no signals at all → fallback to popular
  if (productSignals.size === 0 && !cartDoc?.items?.length) {
    const fallback = await Product.find({ status: "published" })
      .sort({ avgRating: -1, reviewCount: -1 })
      .limit(8)
      .select("name thumbnail avgRating reviewCount variants brand slug createdAt originType")
      .populate("brand", "name logoUrl")
      .lean();
    const fallbackWithCoupons = await attachCoupons(fallback);
    return res.json({ recommendations: fallbackWithCoupons, basis: "popular", signals: {} });
  }

  // ── 4. Find candidates ──────────────────────────────────────────────────
  const excludeIds = [...purchasedProductIds].filter(Boolean);

  const orConds = [];
  if (preferredBrands.length) orConds.push({ brand: { $in: preferredBrands } });
  if (avgPrice > 0) orConds.push({ "variants.price": { $gte: priceLow, $lte: priceHigh } });

  const candidateFilter = {
    status: "published",
    ...(excludeIds.length ? { _id: { $nin: excludeIds } } : {}),
    ...(orConds.length ? { $or: orConds } : {}),
  };

  const candidates = await Product.find(candidateFilter)
    .limit(40)
    .select("name thumbnail avgRating reviewCount variants brand slug createdAt originType")
    .populate("brand", "name logoUrl")
    .lean();

  // ── 5. Score candidates ─────────────────────────────────────────────────
  const maxReviews = Math.max(...candidates.map(p => p.reviewCount ?? 0), 1);

  const scored = candidates.map(p => {
    const pid      = p._id.toString();
    const bid      = p.brand?._id?.toString();
    const minPrice = Math.min(...(p.variants?.map(v => v.price) ?? [0]));

    const inBrand  = preferredBrands.includes(bid);
    const inRange  = avgPrice > 0 && minPrice >= priceLow && minPrice <= priceHigh;
    const inCart   = cartProductIds.has(pid);

    const prevSig  = productSignals.get(pid);
    const familiarityBoost = prevSig && !purchasedProductIds.has(pid) ? prevSig.score * 2 : 0;

    const ratingScore  = (p.avgRating   ?? 0) * 20;
    const reviewScore  = ((p.reviewCount ?? 0) / maxReviews) * 100;

    const recScore =
      ratingScore  * 0.35 +
      reviewScore  * 0.20 +
      (inBrand  ? 30 : 0) +
      (inRange  ? 15 : 0) +
      (inCart   ? 20 : 0) +
      familiarityBoost;

    return {
      ...p,
      _recScore:   Math.round(recScore * 100) / 100,
      _signals: {
        inBrand, inRange, inCart,
        viewed:    prevSig?.events?.has("view")     || false,
        carted:    prevSig?.events?.has("cart")     || inCart,
        purchased: prevSig?.events?.has("purchase") || false,
      },
    };
  });

  const top8 = scored.sort((a, b) => b._recScore - a._recScore).slice(0, 8);

  const basis = [
    preferredBrands.length ? "brand_preference" : null,
    avgPrice > 0            ? "price_range"       : null,
    cartDoc?.items?.length  ? "cart_signals"      : null,
    purchasedProductIds.size? "purchase_history"  : null,
  ].filter(Boolean);

  const top8WithCoupons = await attachCoupons(top8);
  return res.json({
    recommendations: top8WithCoupons,
    basis: basis.length ? basis : ["popular"],
    profile: {
      preferredBrandCount: preferredBrands.length,
      avgPrice:  Math.round(avgPrice),
      priceLow:  Math.round(priceLow),
      priceHigh: Math.round(priceHigh),
      totalSignals: productSignals.size,
    },
  });
});

// ─── Public recommendations (guest) ─────────────────────────────────────────
// GET /api/behaviour/recommendations/public
// Không cần auth — trả về sản phẩm phổ biến nhất (rating + review count)
export const getPublicRecommendations = asyncHandler(async (req, res) => {
  const products = await Product.find({ status: "published" })
    .sort({ avgRating: -1, reviewCount: -1 })
    .limit(8)
    .select("name thumbnail avgRating reviewCount variants brand slug createdAt originType")
    .populate("brand", "name logoUrl")
    .lean();

  const productsWithCoupons = await attachCoupons(products);
  return res.json({ recommendations: productsWithCoupons, basis: "popular" });
});