import { create } from "zustand";

/**
 * Store điều khiển trạng thái mở/đóng ChatWidget từ bất kỳ đâu.
 * Dùng trong NotificationBell để mở popup chat khi click thông báo tin nhắn.
 */
export const useChatStore = create((set) => ({
  open: false,
  openChat: () => set({ open: true }),
  closeChat: () => set({ open: false }),
  toggleChat: () => set((s) => ({ open: !s.open })),
}));