import api from "@/lib/axios";

export const orderService = {
  create:           (data)   => api.post("/orders", data).then(r => r.data),
  getMy:            (params) => api.get("/orders/my", { params }).then(r => r.data),
  getMyById:        (id)     => api.get(`/orders/my/${id}`).then(r => r.data),
  cancelMy:         (id, d)  => api.put(`/orders/my/${id}/cancel`, d).then(r => r.data),
  // admin
  getAll:           (params) => api.get("/orders/admin", { params }).then(r => r.data),
  getById:          (id)     => api.get(`/orders/admin/${id}`).then(r => r.data),
  updateStatus:     (id, d)  => api.put(`/orders/admin/${id}/status`, d).then(r => r.data),
  approveCancel:    (id)     => api.put(`/orders/admin/${id}/approve-cancel`).then(r => r.data),
  rejectCancel:     (id)     => api.put(`/orders/admin/${id}/reject-cancel`).then(r => r.data),
  getRevenue:       (params) => api.get("/orders/admin/revenue", { params }).then(r => r.data),
  getRevenueDetail: (params) => api.get("/orders/admin/revenue/detail", { params }).then(r => r.data),
  // export
  exportExcel:    (params) => api.get("/export/revenue",  { params, responseType: "blob" }).then(r => r.data),
  exportProducts: (params) => api.get("/export/products", { params, responseType: "blob" }).then(r => r.data),
};
