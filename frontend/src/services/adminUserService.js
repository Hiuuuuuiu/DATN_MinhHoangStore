import api from "@/lib/axios";

export const adminUserService = {
  getAll: (params) => api.get("/admin/users", { params }).then(r => r.data),
  getById: (id) => api.get(`/admin/users/${id}`).then(r => r.data),
  create: (data) => api.post("/admin/users", data).then(r => r.data),
  update: (id, data) => api.put(`/admin/users/${id}`, data).then(r => r.data),
  resetPassword: (id, data) => api.put(`/admin/users/${id}/reset-password`, data).then(r => r.data),
};
