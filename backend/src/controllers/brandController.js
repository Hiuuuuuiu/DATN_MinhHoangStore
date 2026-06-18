import Brand from "../models/Brand.js";
import cloudinary from "../libs/cloudinary.js";
import slugify from "slugify";
import { asyncHandler } from "../utils/asyncHandler.js";
import { paginate } from "../utils/paginate.js";

// Lấy danh sách thương hiệu có phân trang và bộ lọc trạng thái hoạt động
export const getBrands = asyncHandler(async (req, res) => {
  const { includeInactive, page = 1, limit = 100 } = req.query;
  const filter = includeInactive === "true" ? {} : { isActive: true };

  const { docs: brands, total, totalPages } = await paginate(Brand, filter, {
    page, limit, sort: { sortOrder: 1, name: 1 },
  });
  return res.json({ brands, total, page: Number(page), totalPages });
});

// Lấy thông tin chi tiết của một thương hiệu đang hoạt động theo định danh đường dẫn (slug)
export const getBrandBySlug = asyncHandler(async (req, res) => {
  const brand = await Brand.findOne({ slug: req.params.slug, isActive: true });
  if (!brand) return res.status(404).json({ message: "Không tìm thấy thương hiệu" });
  return res.json(brand);
});

// Lấy thông tin chi tiết của một thương hiệu bất kỳ bằng ID
export const getBrandById = asyncHandler(async (req, res) => {
  const brand = await Brand.findById(req.params.id);
  if (!brand) return res.status(404).json({ message: "Không tìm thấy thương hiệu" });
  return res.json(brand);
});

// Thực hiện xóa tập tin hình ảnh trên Cloudinary một cách an toàn và bỏ qua lỗi nếu có
async function safeDestroy(publicId) {
  if (!publicId) return;
  try { await cloudinary.uploader.destroy(publicId); }
  catch (err) { console.warn("Không thể xoá ảnh Cloudinary:", err.message); }
}

// Tạo mới một thương hiệu với tên độc duy nhất được tự động chuyển đổi thành slug
export const createBrand = asyncHandler(async (req, res) => {
  const { name, logoUrl, logoId, thumbnailUrl, thumbnailId, description, country, sortOrder } = req.body;
  if (!name) return res.status(400).json({ message: "Thiếu tên thương hiệu" });

  const slug = slugify(name, { lower: true, strict: true });
  if (await Brand.exists({ slug })) return res.status(409).json({ message: "Thương hiệu đã tồn tại" });

  const brand = await Brand.create({
    name, slug, logoUrl, logoId, thumbnailUrl, thumbnailId, description, country, sortOrder,
  });
  return res.status(201).json({ message: "Tạo thương hiệu thành công", brand });
});

// Cập nhật thông tin thương hiệu theo ID và tự động dọn dẹp các tệp ảnh cũ nếu được thay thế
export const updateBrand = asyncHandler(async (req, res) => {
  const {
    name, logoUrl, logoId, thumbnailUrl, thumbnailId,
    description, country, sortOrder, isActive,
    oldLogoId, oldThumbnailId,
  } = req.body;

  if (oldLogoId && logoId && oldLogoId !== logoId) await safeDestroy(oldLogoId);
  if (oldThumbnailId && thumbnailId && oldThumbnailId !== thumbnailId) await safeDestroy(oldThumbnailId);

  const update = { logoUrl, logoId, thumbnailUrl, thumbnailId, description, country, sortOrder, isActive };
  if (name) {
    update.name = name;
    update.slug = slugify(name, { lower: true, strict: true });
  }

  const brand = await Brand.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
  if (!brand) return res.status(404).json({ message: "Không tìm thấy thương hiệu" });
  return res.json({ message: "Cập nhật thành công", brand });
});

// Xóa hoàn toàn một thương hiệu theo ID khỏi hệ thống và gỡ bỏ tất cả hình ảnh liên quan trên Cloudinary
export const deleteBrand = asyncHandler(async (req, res) => {
  const brand = await Brand.findByIdAndDelete(req.params.id);
  if (!brand) return res.status(404).json({ message: "Không tìm thấy thương hiệu" });

  await safeDestroy(brand.logoId);
  await safeDestroy(brand.thumbnailId);

  return res.json({ message: "Đã xoá thương hiệu" });
});