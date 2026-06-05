import api from "@/lib/axios";

export const brandService = {
  getAll:       (params) => api.get("/brands", { params }).then(r => r.data),
  getById:      (id)     => api.get(`/brands/${id}`).then(r => r.data),
  getBySlug:    (slug)   => api.get(`/brands/slug/${slug}`).then(r => r.data),
  create:       (data)   => api.post("/brands", data).then(r => r.data),
  update:       (id, data) => api.put(`/brands/${id}`, data).then(r => r.data),
  toggleStatus: (id, isActive) => api.put(`/brands/${id}`, { isActive }).then(r => r.data),
};
