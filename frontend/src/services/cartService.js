import api from "@/lib/axios";
import { behaviourService } from "./behaviourService";

export const cartService = {
  get:    ()     => api.get("/cart").then(r => r.data),
  add:    async (productId, variantId, quantity = 1) => {
    // Track cart event (fire-and-forget — never blocks UX)
    behaviourService.track({ productId, eventType: "cart", variantId });
    return api.post("/cart/add", { productId, variantId, quantity }).then(r => r.data);
  },
  update: (productId, variantId, quantity) =>
    api.put("/cart/update", { productId, variantId, quantity }).then(r => r.data),
  remove: (productId, variantId) =>
    api.delete("/cart/remove", { data: { productId, variantId } }).then(r => r.data),
  clear:  ()     => api.delete("/cart/clear").then(r => r.data),
};
