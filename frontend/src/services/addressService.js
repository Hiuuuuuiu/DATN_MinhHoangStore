import api from "@/lib/axios";

export const addressService = {
  getAll: () => api.get("/addresses").then(r => r.data),
  create: (data) => api.post("/addresses", data).then(r => r.data),
  update: (id, data) => api.put(`/addresses/${id}`, data).then(r => r.data),
  delete: (id) => api.delete(`/addresses/${id}`).then(r => r.data),
  setDefault: (id) => api.patch(`/addresses/${id}/default`).then(r => r.data),
};