import api from "@/lib/axios";
import { useAuthStore } from "@/stores/useAuthStore";

export const behaviourService = {
  // Track view/cart event (fire-and-forget, only works when logged in)
  track: (data) =>
    api.post("/behaviour/track", data).then(r => r.data).catch(() => {}),

  // Check if logged-in user has any behaviour data
  hasActivity: () =>
    api.get("/behaviour/has-activity").then(r => r.data).catch(() => ({ hasActivity: false })),

  /**
   * Lấy recommendations:
   * - Logged-in → /behaviour/recommendations (personalised multi-signal)
   * - Guest     → /behaviour/recommendations/public (popular fallback)
   *
   * Cả hai endpoint đều trả về { recommendations: [...] }
   * Tương thích với useProducts hook (data?.recommendations)
   */
  getRecommend: () => {
    const { accessToken } = useAuthStore.getState();
    if (accessToken) {
      return api.get("/behaviour/recommendations").then(r => r.data);
    }
    return api.get("/behaviour/recommendations/public").then(r => r.data);
  },
};
