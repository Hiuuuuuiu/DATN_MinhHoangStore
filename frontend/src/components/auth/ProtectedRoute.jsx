import { useAuthStore } from "@/stores/useAuthStore";
import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router";

// Dùng cho các route cần đăng nhập
// Khi chưa đăng nhập: redirect sang /signin?redirect=<current_path>
// Sau khi đăng nhập: SigninForm sẽ đưa user về đúng trang
const ProtectedRoute = () => {
  const { loading } = useAuthStore();
  const [starting, setStarting] = useState(true);
  const location = useLocation();

  useEffect(() => {
    const init = async () => {
      const { accessToken, refresh, fetchMe } = useAuthStore.getState();
      if (!accessToken) {
        await refresh({ silent: true });
      }
      const { accessToken: tokenAfterRefresh } = useAuthStore.getState();
      if (tokenAfterRefresh && !useAuthStore.getState().user) {
        await fetchMe({ silent: true });
      }
      setStarting(false);
    };
    init();
  }, []);

  const { accessToken } = useAuthStore();

  if (starting || loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        Đang tải trang...
      </div>
    );
  }

  if (!accessToken) {
    // Lưu đường dẫn hiện tại để sau khi đăng nhập redirect về
    const redirectPath = location.pathname + location.search;
    return <Navigate to={`/signin?redirect=${encodeURIComponent(redirectPath)}`} replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
