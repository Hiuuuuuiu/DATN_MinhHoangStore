import api from "@/lib/axios";

export const authService = {
  signUp: async (username, password, email, firstName, lastName) => {
    const res = await api.post("/auth/signup", { username, password, email, firstName, lastName }, { withCredentials: true });
    return res.data;
  },

  signIn: async (username, password) => {
    const res = await api.post("/auth/signin", { username, password }, { withCredentials: true });
    return res.data; // { accessToken }
  },

  // Google OAuth
  googleSignIn: async (googleId, email, displayName, avatarUrl, username = null) => {
    const res = await api.post("/auth/google", { googleId, email, displayName, avatarUrl, username }, { withCredentials: true });
    return res.data; // { accessToken } or { needUsername: true }
  },

  // Verify password (để xem username)
  verifyPassword: async (password) => {
    const res = await api.post("/auth/verify-password", { password }, { withCredentials: true });
    return res.data; // { verified: true }
  },

  signOut: async () => {
    return api.post("/auth/signout", {}, { withCredentials: true });
  },

  fetchMe: async () => {
    const res = await api.get("/users/me", { withCredentials: true });
    return res.data.user;
  },

  updateMe: async (data) => {
    const res = await api.put("/users/me", data, { withCredentials: true });
    return res.data.user;
  },

  refresh: async () => {
    const res = await api.post("/auth/refresh", {}, { withCredentials: true });
    return res.data.accessToken;
  },

  // Gửi OTP đến email mới (bước 1 đổi email)
  sendChangeEmailOtp: async (newEmail) => {
    const res = await api.post("/auth/send-change-email-otp", { newEmail }, { withCredentials: true });
    return res.data; // { message, sentTo }
  },

  // Xác thực OTP → đổi email thật sự (bước 2)
  changeEmail: async (otp) => {
    const res = await api.post("/auth/change-email", { otp }, { withCredentials: true });
    return res.data; // { message, user }
  },
};