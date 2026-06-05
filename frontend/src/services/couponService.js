import api from "@/lib/axios";

export const couponService = {
  getAll: (params) => api.get("/coupons", { params }).then(r => r.data),
  create: (data) => api.post("/coupons", data).then(r => r.data),
  update: (id, data) => api.put(`/coupons/${id}`, data).then(r => r.data),
  delete: (id) => api.delete(`/coupons/${id}`).then(r => r.data),
  validate: (data) => api.post("/coupons/validate", data).then(r => r.data),
};
