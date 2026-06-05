import api from "@/lib/axios";

export const bannerService = {
  getAll: (params = {}) =>
    api.get("/banners", { params: { includeInactive: true, limit: 100, ...params } }).then((r) => r.data),

  getById: (id) => api.get(`/banners/${id}`).then((r) => r.data),

  create: (data) => api.post("/banners", data).then((r) => r.data),

  // Tự động gửi oldImageId để backend xoá ảnh cũ trên Cloudinary
  update: (id, data) => api.put(`/banners/${id}`, data).then((r) => r.data),
};