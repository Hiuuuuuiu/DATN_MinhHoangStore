import { create } from "zustand";
import { io } from "socket.io-client";

/**
 * Zustand store quản lý Socket.IO connection.
 * Kết nối sau khi user đăng nhập, ngắt khi đăng xuất.
 */
export const useSocketStore = create((set, get) => ({
  socket: null,
  connected: false,

  connect: (accessToken) => {
    const existing = get().socket;

    // Nếu socket đã connected với cùng token thì giữ nguyên, không tạo mới
    if (existing?.connected) return;

    // Nếu có socket cũ chưa connected (đang kết nối) → disconnect trước
    if (existing) {
      existing.disconnect();
    }

    const socket = io(import.meta.env.VITE_API_URL || "", {
      auth: { token: accessToken },
      transports: ["websocket"],
      reconnectionAttempts: 5,
    });

    socket.on("connect", () => {
      set({ connected: true });
    });

    socket.on("disconnect", () => {
      set({ connected: false });
    });

    set({ socket });
  },

  disconnect: () => {
    get().socket?.disconnect();
    set({ socket: null, connected: false });
  },
}));