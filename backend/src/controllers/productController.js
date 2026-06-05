import Product from "../models/Product.js";
import Brand from "../models/Brand.js";
import Coupon from "../models/Coupon.js";
import cloudinary from "../libs/cloudinary.js";
import slugify from "slugify";
import { asyncHandler } from "../utils/asyncHandler.js";
import { paginate } from "../utils/paginate.js";
import { productsIndex, toMeiliDoc } from "../libs/meili.js";
import { getActiveCouponMap } from "../utils/couponMap.js";

// ─── Meili sync helpers (fire-and-forget, không block response) ───────────────
async function meiliUpsert(product) {
  try {
    const productId = product._id ?? product.id;
    // Lấy activeCoupons để đồng bộ giá đúng vào Meilisearch
    const couponMap = await getActiveCouponMap([productId]);
    const coupons   = couponMap[productId.toString()] || [];
    await productsIndex().addDocuments([toMeiliDoc(product, coupons)], { primaryKey: "id" });
  } catch (e) {
    console.warn("[Meili] upsert failed:", e.message);
  }
}
function meiliDelete(productId) {
  productsIndex().deleteDocument(productId.toString())
    .catch((e) => console.warn("[Meili] delete failed:", e.message));
}

// ─── Cloudinary helpers ───────────────────────────────────────────────────────
async function safeDestroy(publicId) {
  if (!publicId) return;
  try { await cloudinary.uploader.destroy(publicId); }
  catch (err) { console.warn("[Cloudinary] safeDestroy failed:", publicId, err.message); }
}

function collectProductPublicIds(product) {
  const ids = [];
  if (product.thumbnailId) ids.push(product.thumbnailId);
  (product.imageIds || []).forEach((pid) => { if (pid) ids.push(pid); });
  (product.variants || []).forEach((v) => {
    (v.imageIds || []).forEach((pid) => { if (pid) ids.push(pid); });
  });
  (product.description || []).forEach((block) => {
    if (block.type === "image" && block.imageId) ids.push(block.imageId);
  });
  return ids;
}

// ─── Shared helpers ───────────────────────────────────────────────────────────
const SORT_MAP = {
  newest:     { createdAt: -1 },
  oldest:     { createdAt: 1 },
  price_asc:  { "variants.0.price": 1 },
  price_desc: { "variants.0.price": -1 },
  rating:     { avgRating: -1 },
};

async function brandIdsFromSearch(search) {
  const brands = await Brand.find({ name: { $regex: search, $options: "i" } }).select("_id");
  return brands.map((b) => b._id);
}

async function buildSearchFilter(search) {
  const brandIds = await brandIdsFromSearch(search);
  return {
    $or: [
      { name: { $regex: search, $options: "i" } },
      ...(brandIds.length ? [{ brand: { $in: brandIds } }] : []),
    ],
  };
}

function buildPriceFilter(minPrice, maxPrice) {
  if (!minPrice && !maxPrice) return null;
  const f = {};
  if (minPrice) f.$gte = Number(minPrice);
  if (maxPrice) f.$lte = Number(maxPrice);
  return f;
}


/** Gắn activeCoupons vào mảng product (dùng chung cho mọi endpoint public) */
async function attachCoupons(products) {
  if (!products.length) return products;
  const ids = products.map((p) => p._id ?? p.id);
  const couponMap = await getActiveCouponMap(ids);
  return products.map((p) => {
    const key = (p._id ?? p.id).toString();
    const activeCoupons = couponMap[key] || [];
    // Hỗ trợ cả Mongoose doc (toObject) và plain object (aggregate)
    if (typeof p.toObject === "function") {
      return { ...p.toObject(), activeCoupons };
    }
    return { ...p, activeCoupons };
  });
}

// ─── PUBLIC ───────────────────────────────────────────────────────────────────

export const getProducts = asyncHandler(async (req, res) => {
  const { page = 1, limit = 12, search, brand, minPrice, maxPrice, status = "published", sort = "newest", inStock, featured, onSale } = req.query;

  // Nếu featured=true → sort theo featuredScore (avgRating * ln(reviewCount+1))
  if (featured === "true") {
    const matchFilter = { status };
    if (brand) {
      const isObjectId = /^[a-f\d]{24}$/i.test(brand);
      const brandDoc = await Brand.findOne(isObjectId ? { _id: brand } : { slug: brand });
      if (brandDoc) matchFilter.brand = brandDoc._id;
    }
    if (inStock === "true") matchFilter.$expr = { $gt: [{ $sum: "$variants.stock" }, 0] };
    if (minPrice || maxPrice) {
      const pf = {};
      if (minPrice) pf.$gte = Number(minPrice);
      if (maxPrice) pf.$lte = Number(maxPrice);
      matchFilter["variants.price"] = pf;
    }

    const pageNum  = Number(page);
    const limitNum = Number(limit);
    const skip     = (pageNum - 1) * limitNum;

    const aggResult = await Product.aggregate([
      { $match: matchFilter },
      { $addFields: { featuredScore: { $multiply: ["$avgRating", { $ln: { $add: ["$reviewCount", 1] } }] } } },
      { $sort: { featuredScore: -1, avgRating: -1 } },
      {
        $facet: {
          docs: [
            { $skip: skip },
            { $limit: limitNum },
            {
              $lookup: {
                from: "brands", localField: "brand", foreignField: "_id", as: "brand",
                pipeline: [{ $project: { name: 1, slug: 1, logoUrl: 1 } }],
              },
            },
            { $unwind: { path: "$brand", preserveNullAndEmptyArrays: true } },
            { $project: { name: 1, slug: 1, thumbnail: 1, avgRating: 1, reviewCount: 1, variants: 1, brand: 1, createdAt: 1, featuredScore: 1, originType: 1 } },
          ],
          countArr: [{ $count: "total" }],
        },
      },
    ]);

    let docs       = aggResult[0]?.docs ?? [];
    let total      = aggResult[0]?.countArr[0]?.total ?? 0;
    let totalPages = Math.ceil(total / limitNum) || 1;
    let products   = await attachCoupons(docs);

    // onSale filter: chỉ giữ sản phẩm có activeCoupons
    if (onSale === "true") {
      products  = products.filter((p) => (p.activeCoupons || []).length > 0);
      total     = products.length;
      totalPages = Math.ceil(total / limitNum) || 1;
    }

    return res.json({ products, total, page: pageNum, totalPages });
  }

  const filter = { status };
  if (search) Object.assign(filter, await buildSearchFilter(search));

  if (brand) {
    const isObjectId = /^[a-f\d]{24}$/i.test(brand);
    const brandDoc = await Brand.findOne(isObjectId ? { _id: brand } : { slug: brand });
    if (brandDoc) filter.brand = brandDoc._id;
  }

  const priceFilter = buildPriceFilter(minPrice, maxPrice);
  if (priceFilter) filter["variants.price"] = priceFilter;
  if (inStock === "true") {
    filter.$expr = { $gt: [{ $sum: "$variants.stock" }, 0] };
  }

  // onSale: lọc ở DB — chỉ lấy sản phẩm có coupon đang active
  if (onSale === "true") {
    const now = new Date();
    const activeCoupons = await Coupon.find({
      isActive: true,
      $and: [
        { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
      ],
    }).select("applicableProducts");

    const idsWithPromo = [...new Set(
      activeCoupons.flatMap((c) => c.applicableProducts.map((p) => p.toString()))
    )];
    filter._id = { $in: idsWithPromo };
  }

  const { docs: products, total, totalPages } = await paginate(Product, filter, {
    page, limit,
    sort: SORT_MAP[sort] || SORT_MAP.newest,
    select: "-variants.images -createdBy",
    populate: [{ path: "brand", select: "name slug logoUrl" }],
  });

  const productsWithCoupons = await attachCoupons(products);
  return res.json({ products: productsWithCoupons, total, page: Number(page), totalPages });
});

export const getProductBySlug = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug })
    .populate("brand", "name slug logoUrl country");
  if (!product) return res.status(404).json({ message: "Không tìm thấy sản phẩm" });

  const [withCoupon] = await attachCoupons([product]);
  return res.json(withCoupon);
});

export const getFeaturedProducts = asyncHandler(async (req, res) => {
  const { limit = 10 } = req.query;
  const products = await Product.aggregate([
    { $match: { status: "published" } },
    {
      $addFields: {
        featuredScore: {
          $multiply: [
            "$avgRating",
            { $ln: { $add: ["$reviewCount", 1] } },
          ],
        },
      },
    },
    { $sort: { featuredScore: -1, avgRating: -1 } },
    { $limit: Number(limit) },
    {
      $lookup: {
        from: "brands",
        localField: "brand",
        foreignField: "_id",
        as: "brand",
        pipeline: [{ $project: { name: 1, slug: 1, logoUrl: 1 } }],
      },
    },
    { $unwind: { path: "$brand", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        name: 1, slug: 1, thumbnail: 1, avgRating: 1, reviewCount: 1,
        variants: 1, brand: 1, createdAt: 1, featuredScore: 1, originType: 1,
      },
    },
  ]);

  const productsWithCoupons = await attachCoupons(products);
  return res.json({ products: productsWithCoupons });
});

// ─── ADMIN ────────────────────────────────────────────────────────────────────

export const getAdminProducts = asyncHandler(async (req, res) => {
  const {
    page = 1, limit = 15,
    search, brand, status,
    stock, promotion,
    sort = "newest",
    minPrice, maxPrice,
  } = req.query;

  const filter = {};
  if (search)  Object.assign(filter, await buildSearchFilter(search));
  if (brand)   filter.brand  = brand;
  if (status)  filter.status = status;

  const priceFilter = buildPriceFilter(minPrice, maxPrice);
  if (priceFilter) filter["variants.price"] = priceFilter;

  if (stock === "instock")    filter.$expr = { $gt: [{ $sum: "$variants.stock" }, 0] };
  else if (stock === "outofstock") filter.$expr = { $eq: [{ $sum: "$variants.stock" }, 0] };

  if (promotion === "yes" || promotion === "no") {
    const now = new Date();
    const activeCoupons = await Coupon.find({
      isActive: true,
      $and: [
        { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
      ],
    }).select("applicableProducts");

    const idsWithPromo = new Set(
      activeCoupons.flatMap((c) => c.applicableProducts.map((p) => p.toString()))
    );
    filter._id = promotion === "yes" ? { $in: [...idsWithPromo] } : { $nin: [...idsWithPromo] };
  }

  const { docs: products, total, totalPages } = await paginate(Product, filter, {
    page, limit,
    sort: SORT_MAP[sort] || SORT_MAP.newest,
    select: "name brand slug status thumbnail thumbnailId images imageIds originType regionCode tags avgRating reviewCount createdAt variants description specs",
    populate: [{ path: "brand", select: "name slug" }],
  });

  const productsWithCoupons = await attachCoupons(products);
  return res.json({ products: productsWithCoupons, total, page: Number(page), totalPages });
});

export const createProduct = asyncHandler(async (req, res) => {
  const { name, brand, description, status, specs, variants, thumbnail, thumbnailId, images, imageIds, tags, originType, regionCode } = req.body;

  if (!name || !brand) return res.status(400).json({ message: "Thiếu tên hoặc thương hiệu" });
  if (!variants?.length) return res.status(400).json({ message: "Phải có ít nhất 1 biến thể" });

  const resolvedOriginType = originType || "chinh_hang_vna";
  const resolvedRegionCode = resolvedOriginType === "nhap_khau" ? (regionCode || "") : "";
  if (resolvedOriginType === "nhap_khau" && regionCode && !["LL/A", "ZP/A", "J/A"].includes(regionCode)) {
    return res.status(400).json({ message: "Region code không hợp lệ" });
  }

  const brandDoc = await Brand.findById(brand);
  if (!brandDoc) return res.status(404).json({ message: "Thương hiệu không tồn tại" });

  let slug = slugify(name, { lower: true, strict: true });
  if (await Product.exists({ slug })) slug = `${slug}-${Date.now()}`;

  const product = await Product.create({
    name, brand, slug,
    description: Array.isArray(description)
      ? description.filter((b) => b && ["heading", "paragraph", "image"].includes(b.type))
      : [],
    originType: resolvedOriginType,
    regionCode: resolvedRegionCode,
    status: status || "draft",
    specs, variants, thumbnail, thumbnailId, images: images || [], imageIds: imageIds || [], tags,
    createdBy: req.user._id,
  });

  await product.populate("brand", "name slug");
  if (product.status === "published") meiliUpsert(product);
  return res.status(201).json({ message: "Tạo sản phẩm thành công", product });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const { name, description, originType, regionCode, ...rest } = req.body;

  const existing = await Product.findById(req.params.id).lean();
  if (!existing) return res.status(404).json({ message: "Không tìm thấy sản phẩm" });

  const update = { ...rest };

  if (name) {
    update.name = name;
    update.slug = slugify(name, { lower: true, strict: true });
  }
  if (description !== undefined) {
    const validTypes = ["heading", "paragraph", "image"];
    update.description = Array.isArray(description)
      ? description.filter((b) => b && validTypes.includes(b.type))
      : [];
  }
  if (originType !== undefined) {
    update.originType = originType;
    update.regionCode = originType === "nhap_khau" ? (regionCode || "") : "";
  }

  const product = await Product.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true })
    .populate("brand", "name slug");
  if (!product) return res.status(404).json({ message: "Không tìm thấy sản phẩm" });

  // ── Dọn Cloudinary ──────────────────────────────────────────────────────────
  if (existing.thumbnailId && product.thumbnailId && existing.thumbnailId !== product.thumbnailId) {
    await safeDestroy(existing.thumbnailId);
  }
  if (existing.thumbnailId && !product.thumbnailId) {
    await safeDestroy(existing.thumbnailId);
  }

  // Dọn ảnh gallery product bị xoá
  const oldGalleryIds = new Set((existing.imageIds || []).filter(Boolean));
  const newGalleryIds = new Set((product.imageIds || []).filter(Boolean));
  for (const pid of oldGalleryIds) {
    if (!newGalleryIds.has(pid)) await safeDestroy(pid);
  }

  const oldVariantIds = new Set();
  (existing.variants || []).forEach((v) => {
    (v.imageIds || []).forEach((pid) => { if (pid) oldVariantIds.add(pid); });
  });
  const newVariantIds = new Set();
  (product.variants || []).forEach((v) => {
    (v.imageIds || []).forEach((pid) => { if (pid) newVariantIds.add(pid); });
  });
  for (const pid of oldVariantIds) {
    if (!newVariantIds.has(pid)) await safeDestroy(pid);
  }

  const oldDescIds = new Set(
    (existing.description || []).filter((b) => b.type === "image" && b.imageId).map((b) => b.imageId)
  );
  const newDescIds = new Set(
    (product.description || []).filter((b) => b.type === "image" && b.imageId).map((b) => b.imageId)
  );
  for (const pid of oldDescIds) {
    if (!newDescIds.has(pid)) await safeDestroy(pid);
  }

  if (product.status === "published") meiliUpsert(product);
  else meiliDelete(product._id);

  return res.json({ message: "Cập nhật thành công", product });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) return res.status(404).json({ message: "Không tìm thấy sản phẩm" });

  const publicIds = collectProductPublicIds(product);
  await Promise.all(publicIds.map(safeDestroy));

  meiliDelete(product._id);
  return res.sendStatus(204);
});