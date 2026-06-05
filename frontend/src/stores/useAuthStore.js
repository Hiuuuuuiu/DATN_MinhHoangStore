import { create } from "zustand";
import { toast } from "sonner";
import { authService } from "@/services/authService";

export const useAuthStore = create((set, get) => ({
  accessToken: null,
  user: null,
  loading: false,

  setAccessToken: (accessToken) => set({ accessToken }),
  clearState: () => set({ accessToken: null, user: null, loading: false }),

  signUp: async (username, password, email, firstName, lastName) => {
    try {
      set({ loading: true });
      await authService.signUp(username, password, email, firstName, lastName);
      toast.success("Đăng ký thành công! Bạn sẽ được chuyển sang trang đăng nhập.");
    } catch (error) {
      const msg = error.response?.data?.message || "Đăng ký không thành công";
      toast.error(msg);
      throw error;
    } finally {
      set({ loading: false });
    }
  },

  signIn: async (username, password) => {
    try {
      set({ loading: true });
      const { accessToken } = await authService.signIn(username, password);
      get().setAccessToken(accessToken);
      await get().fetchMe();
      import("@/stores/useCartStore").then(({ useCartStore }) => {
        useCartStore.getState().syncGuestCartToServer();
      });
      toast.success("Chào mừng bạn quay lại với Minh Hoang Store");
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || "Tên đăng nhập hoặc mật khẩu không chính xác!");
      return false;
    } finally {
      set({ loading: false });
    }
  },

  // Google Sign-In
  googleSignIn: async (googleId, email, displayName, avatarUrl, username = null) => {
    try {
      set({ loading: true });
      const data = await authService.googleSignIn(googleId, email, displayName, avatarUrl, username);
      if (data.needUsername) {
        return { success: false, needUsername: true, googleId, email, displayName, avatarUrl };
      }
      get().setAccessToken(data.accessToken);
      await get().fetchMe();
      import("@/stores/useCartStore").then(({ useCartStore }) => {
        useCartStore.getState().syncGuestCartToServer();
      });
      toast.success("Đăng nhập Google thành công 🎉");
      return { success: true };
    } catch (error) {
      if (error.response?.data?.needUsername) {
        return { success: false, needUsername: true, googleId, email, displayName, avatarUrl };
      }
      toast.error(error.response?.data?.message || "Đăng nhập Google thất bại");
      return { success: false };
    } finally {
      set({ loading: false });
    }
  },

  signOut: async () => {
    try {
      await authService.signOut();
      get().clearState();
      toast.success("Logout thành công!");
    } catch {
      get().clearState();
    }
  },

  fetchMe: async ({ silent = false } = {}) => {
    try {
      set({ loading: true });
      const user = await authService.fetchMe();
      set({ user });
    } catch (error) {
      set({ user: null, accessToken: null });
      if (!silent) toast.error("Lỗi xảy ra khi lấy dữ liệu người dùng. Hãy thử lại!");
    } finally {
      set({ loading: false });
    }
  },

  refresh: async ({ silent = false } = {}) => {
    try {
      set({ loading: true });
      const { user, fetchMe, setAccessToken } = get();
      const accessToken = await authService.refresh();
      setAccessToken(accessToken);
      if (!user) await fetchMe();
    } catch {
      if (!silent && get().accessToken) toast.error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!");
      get().clearState();
    } finally {
      set({ loading: false });
    }
  },
}));
