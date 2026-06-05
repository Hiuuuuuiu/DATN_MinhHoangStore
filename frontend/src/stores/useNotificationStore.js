import { create } from "zustand";
import api from "@/lib/axios";

export const useNotificationStore = create((set, get) => ({
  notifications: [],
  unreadCount: 0,
  loading: false,

  fetchNotifications: async () => {
    const { useAuthStore } = await import("@/stores/useAuthStore");
    const { accessToken } = useAuthStore.getState();
    if (!accessToken) {
      console.warn("[Notif] fetchNotifications bỏ qua — chưa có accessToken");
      return;
    }
    try {
      set({ loading: true });
      const { data } = await api.get("/chat/notifications");
      set({
        notifications: data.notifications,
        unreadCount: data.unreadCount,
      });
    } catch (err) {
      console.error("[Notif] fetchNotifications lỗi:", err?.response?.status, err?.response?.data || err.message);
    } finally {
      set({ loading: false });
    }
  },

  addNotification: (notif) => {
    set((s) => ({
      notifications: [notif, ...s.notifications],
      unreadCount: s.unreadCount + 1,
    }));
  },

  markAllRead: async () => {
    try {
      await api.patch("/chat/notifications/read", { ids: [] });
      set((s) => ({
        notifications: s.notifications.map((n) => ({ ...n, isRead: true })),
        unreadCount: 0,
      }));
    } catch (err) {
      console.error("Lỗi đánh dấu đọc:", err);
    }
  },

  markRead: async (ids) => {
    try {
      const { data } = await api.patch("/chat/notifications/read", { ids });
      set((s) => ({
        notifications: s.notifications.map((n) =>
          ids.includes(n._id) ? { ...n, isRead: true } : n
        ),
        unreadCount: data.unreadCount,
      }));
    } catch (err) {
      console.error("Lỗi đánh dấu đọc:", err);
    }
  },
}));