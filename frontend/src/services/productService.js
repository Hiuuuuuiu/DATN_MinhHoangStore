import api from "@/lib/axios";
import { behaviourService } from "./behaviourService";

export const productService = {
  getAll:       (params) => api.get("/products", { params }).then(r => r.data),
  getFeatured:  (params) => api.get("/products/featured", { params }).then(r => r.data),
  getAdminList: (params) => api.get("/products/admin/list", { params }).then(r => r.data),

  // View tracking: call after fetching product detail (fire-and-forget)
  getBySlug: async (slug) => {
    const data = await api.get(`/products/${slug}`).then(r => r.data);
    // Track view with the product _id
    if (data?._id) {
      behaviourService.track({ productId: data._id, eventType: "view" });
    }
    return data;
  },

  create: (data)   => api.post("/products", data).then(r => r.data),
  update: (id, d)  => api.put(`/products/${id}`, d).then(r => r.data),
  delete: (id)     => api.delete(`/products/${id}`).then(r => r.data),
};
