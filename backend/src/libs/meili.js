import { MeiliSearch } from "meilisearch";

const MEILI_HOST  = process.env.MEILISEARCH_HOST  || "http://localhost:7700";
const MEILI_KEY   = process.env.MEILISEARCH_MASTER_KEY || "";
const MEILI_INDEX = process.env.MEILISEARCH_INDEX || "products";

export const meili = new MeiliSearch({ host: MEILI_HOST, apiKey: MEILI_KEY });
export const productsIndex = () => meili.index(MEILI_INDEX);

/**
 * Map một Product document (đã populate brand) thành Meilisearch document.
 * Meilisearch bắt buộc field "id" là string.
 * Hỗ trợ cả Mongoose document lẫn plain object (lean).
 */
export function toMeiliDoc(product, activeCoupons) {
  // Nếu là Mongoose document → chuyển sang plain object để đọc subdoc an toàn
  const p = typeof product.toObject === "function" ? product.toObject() : product;

  const coupons = activeCoupons ?? p.activeCoupons ?? [];

  // Map variants — đảm bảo luôn là plain number, không phải Mongoose value wrapper
  const variants = (p.variants || []).map((v) => ({
    price:        Number(v.price)        || 0,
    comparePrice: v.comparePrice != null ? Number(v.comparePrice) : null,
    stock:        Number(v.stock)        || 0,
    color:        v.color  || "",
    storage:      v.storage || "",
  }));

  return {
    id:            p._id.toString(),
    _id:           p._id.toString(),
    name:          p.name,
    slug:          p.slug,
    status:        p.status,
    thumbnail:     p.thumbnail || null,
    brand:         p.brand
                     ? { _id: p.brand._id?.toString(), name: p.brand.name }
                     : null,
    variants,
    tags:          p.tags || [],
    avgRating:     p.avgRating   || 0,
    reviewCount:   p.reviewCount || 0,
    activeCoupons: coupons,
    createdAt:     p.createdAt?.toISOString?.() || null,
  };
}

/**
 * Cấu hình index settings (chỉ cần gọi 1 lần khi setup).
 */
export async function configureMeiliIndex() {
  const index = productsIndex();
  await index.updateSettings({
    searchableAttributes: ["name", "brand.name", "tags"],
    filterableAttributes: ["status", "brand._id", "avgRating"],
    sortableAttributes:   ["avgRating", "reviewCount", "createdAt"],
    displayedAttributes:  ["*"],
  });
  console.log("✅ Meilisearch index configured");
}

/**
 * Re-sync danh sách products (kèm activeCoupons) vào Meilisearch.
 * Dùng khi tạo/sửa/xóa coupon để giá hiển thị trong SearchModal luôn đúng.
 */
export async function syncProductsWithCoupons(products, couponMap) {
  if (!products.length) return;
  const docs = products.map((p) => {
    const key     = p._id?.toString();
    const coupons = couponMap[key] || [];
    return toMeiliDoc(p, coupons);
  });
  await productsIndex().addDocuments(docs, { primaryKey: "id" });
}
