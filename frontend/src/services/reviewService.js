import api from "@/lib/axios";

export const reviewService = {
  getByProduct: (productId, params) => api.get(`/products/${productId}/reviews`, { params }).then(r => r.data),
  canReview:    (productId)         => api.get(`/products/${productId}/can-review`).then(r => r.data),
  create: (productId, data) => api.post(`/products/${productId}/reviews`, data).then(r => r.data),
  deleteMyReview: (id) => api.delete(`/reviews/${id}`).then(r => r.data),
  // admin
  getAll: (params) => api.get("/admin/reviews", { params }).then(r => r.data),
  updateStatus: (id, data) => api.put(`/admin/reviews/${id}/status`, data).then(r => r.data),
};