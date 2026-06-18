import Product from "../models/Product.js";
import Brand from "../models/Brand.js";
import Coupon from "../models/Coupon.js";
import cloudinary from "../libs/cloudinary.js";
import slugify from "slugify";
import { asyncHandler } from "../utils/asyncHandler.js";
import { paginate } from "../utils/paginate.js";
import { productsIndex, toMeiliDoc } from "../libs/meili.js";
import { getActiveCouponMap } from "../utils/couponMap.js";

// Đồng bộ hoặc cập nhật thông tin dữ liệu sản phẩm cùng mã giảm giá đang hoạt động lên công cụ tìm kiếm Meilisearch
async function meiliUpsert(product) {
  try {
    const productId = product._id ?? product.id;
    const couponMap = await getActiveCouponMap([productId]);
    const coupons   = couponMap[productId.toString()] || [];
    await productsIndex().addDocuments([toMeiliDoc(product, coupons)], { primaryKey: "id" });
  } catch (e) {
    console.warn("[Meili] upsert failed:", e.message);
  }
}

// Xóa bỏ dữ liệu index của một sản phẩm cụ thể khỏi hệ thống tìm kiếm Meilisearch theo ID
function meiliDelete(productId) {
  productsIndex().deleteDocument(productId.toString())
    .catch((e) => console.warn("[Meili] delete failed:", e.message));
}

// Thực hiện xóa một tệp tin hình ảnh một cách an toàn trên Cloudinary dựa vào Public ID được cung cấp
async function safeDestroy(publicId) {
  if (!publicId) return;
  try { await cloudinary.uploader.destroy(publicId); }
  catch (err) { console.warn("[Cloudinary] safeDestroy failed:", publicId, err.message); }
}

// Gom tất cả các Public ID của hình ảnh thuộc về sản phẩm từ ảnh đại diện, bộ sưu tập, biến thể đến bài viết mô tả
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

const SORT_MAP = {
  newest:     { createdAt: -1 },
  oldest:     { createdAt: 1 },
  price_asc:  { "variants.0.price": 1 },
  price_desc: { "variants.0.price": -1 },
  rating:     { avgRating: -1 },
};

// Tìm kiếm các thương hiệu theo tên để lấy ra danh sách các ObjectId tương ứng của chúng
async function brandIdsFromSearch(search) {
  const brands = await Brand.find({ name: { $regex: search, $options: "i" } }).select("_id");
  return brands.map((b) => b._id);
}

// Xây dựng điều kiện bộ lọc tìm kiếm MongoDB theo tên sản phẩm hoặc theo danh sách ID thương hiệu tìm được
async function buildSearchFilter(search) {
  const brandIds = await brandIdsFromSearch(search);
  return {
    $or: [
      { name: { $regex: search, $options: "i" } },
      ...(brandIds.length ? [{ brand: { $in: brandIds } }] : []),
    ],
  };
}

// Khởi tạo đối tượng bộ lọc khoảng giá dựa trên giá trị tối thiểu và tối đa được truyền vào
function buildPriceFilter(minPrice, maxPrice) {
  if (!minPrice && !maxPrice) return null;
  const f = {};
  if (minPrice) f.$gte = Number(minPrice);
  if (maxPrice) f.$lte = Number(maxPrice);
  return f;
}

// Tra cứu và tích hợp danh sách các mã giảm giá đang có hiệu lực vào từng sản phẩm tương ứng trong danh sách
async function attachCoupons(products) {
  if (!products.length) return products;
  const ids = products.map((p) => p._id ?? p.id);
  const couponMap = await getActiveCouponMap(ids);
  return products.map((p) => {
    const key = (p._id ?? p.id).toString();
    const activeCoupons = couponMap[key] || [];
    if (typeof p.toObject === "function") {
      return { ...p.toObject(), activeCoupons };
    }
    return { ...p, activeCoupons };
  });
}

// Lấy danh sách sản phẩm hiển thị phía Client hỗ trợ tìm kiếm, phân trang, phân loại nâng cao và lọc theo khuyến mãi
export const getProducts = asyncHandler(async (req, res) => {
  const { page = 1, limit = 12, search, brand, minPrice, maxPrice, status = "published", sort = "newest", inStock, featured, onSale } = req.query;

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

// Tìm kiếm và hiển thị thông tin chi tiết của một sản phẩm duy nhất dựa trên đường dẫn định danh dạng slug
export const getProductBySlug = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug })
    .populate("brand", "name slug logoUrl country");
  if (!product) return res.status(404).json({ message: "Không tìm thấy sản phẩm" });

  const [withCoupon] = await attachCoupons([product]);
  return res.json(withCoupon);
});

// Lấy danh sách giới hạn các sản phẩm nổi bật được tính toán và sắp xếp tự động dựa trên số điểm đánh giá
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

// Tìm kiếm, phân trang và liệt kê toàn bộ danh sách sản phẩm với các bộ lọc chi tiết dành cho trang quản trị hệ thống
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

  if (stock === "instock")     filter.$expr = { $gt: [{ $sum: "$variants.stock" }, 0] };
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

// Tiếp nhận thông tin đầu vào, chuẩn hóa dữ liệu, sinh đường dẫn slug tự động để khởi tạo một sản phẩm mới trong cơ sở dữ liệu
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

// Thay đổi thông tin sản phẩm hiện tại, tự động dọn dẹp các tệp hình ảnh cũ không còn sử dụng trên Cloudinary và cập nhật lại Meilisearch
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

  if (existing.thumbnailId && product.thumbnailId && existing.thumbnailId !== product.thumbnailId) {
    await safeDestroy(existing.thumbnailId);
  }
  if (existing.thumbnailId && !product.thumbnailId) {
    await safeDestroy(existing.thumbnailId);
  }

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

// Xóa bỏ hoàn toàn một sản phẩm khỏi hệ thống cơ sở dữ liệu MongoDB, công cụ Meilisearch và toàn bộ ảnh lưu trữ trên Cloudinary
export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) return res.status(404).json({ message: "Không tìm thấy sản phẩm" });

  const publicIds = collectProductPublicIds(product);
  await Promise.all(publicIds.map(safeDestroy));

  meiliDelete(product._id);
  return res.sendStatus(204);
});