import Banner from "../models/Banner.js";
import cloudinary from "../libs/cloudinary.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { paginate } from "../utils/paginate.js";

// Lấy danh sách các banner có áp dụng bộ lọc điều kiện và phân trang
export const getBanners = asyncHandler(async (req, res) => {
  const {
    includeInactive,
    position,
    page = 1,
    limit = 20,
    dateFrom,
    dateTo,
  } = req.query;

  const filter = {};
  if (includeInactive !== "true") filter.isActive = true;
  if (position) filter.position = position;

  if (dateFrom || dateTo) {
    const dateFilter = {};
    if (dateFrom) dateFilter.$gte = new Date(dateFrom);
    if (dateTo)   dateFilter.$lte = new Date(dateTo);
    filter.$or = [
      { startDate: { ...dateFilter } },
      { startDate: null },
    ];
  }

  const { docs: banners, total, totalPages } = await paginate(Banner, filter, {
    page,
    limit,
    sort: { sortOrder: 1, createdAt: -1 },
  });
  return res.json({ banners, total, page: Number(page), totalPages });
});

// Lấy thông tin chi tiết của một banner cụ thể thông qua ID
export const getBannerById = asyncHandler(async (req, res) => {
  const banner = await Banner.findById(req.params.id);
  if (!banner) return res.status(404).json({ message: "Không tìm thấy banner" });
  return res.json(banner);
});

// Tạo mới một banner vào cơ sở dữ liệu với các thông tin được cung cấp
export const createBanner = asyncHandler(async (req, res) => {
  const {
    title, subtitle, imageUrl, imageId,
    linkUrl, linkLabel, position, isActive, sortOrder, startDate, endDate,
  } = req.body;

  if (!title)    return res.status(400).json({ message: "Thiếu tiêu đề banner" });
  if (!imageUrl) return res.status(400).json({ message: "Thiếu ảnh banner" });

  const banner = await Banner.create({
    title, subtitle, imageUrl, imageId, linkUrl, linkLabel,
    position, isActive, sortOrder, startDate, endDate,
  });
  return res.status(201).json({ message: "Tạo banner thành công", banner });
});

// Cập nhật thông tin banner theo ID và tự động dọn dẹp ảnh cũ trên Cloudinary nếu có thay đổi
export const updateBanner = asyncHandler(async (req, res) => {
  const {
    title, subtitle, imageUrl, imageId,
    linkUrl, linkLabel, position, isActive, sortOrder, startDate, endDate,
    oldImageId,
  } = req.body;

  if (oldImageId && imageId && oldImageId !== imageId) {
    try {
      await cloudinary.uploader.destroy(oldImageId);
    } catch (err) {
      console.warn("Không thể xoá ảnh cũ trên Cloudinary:", err.message);
    }
  }

  const banner = await Banner.findByIdAndUpdate(
    req.params.id,
    { title, subtitle, imageUrl, imageId, linkUrl, linkLabel, position, isActive, sortOrder, startDate, endDate },
    { new: true, runValidators: true }
  );
  if (!banner) return res.status(404).json({ message: "Không tìm thấy banner" });
  return res.json({ message: "Cập nhật thành công", banner });
});