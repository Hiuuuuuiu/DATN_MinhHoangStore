import { useAuthStore } from "@/stores/useAuthStore";
import { Navigate, Outlet } from "react-router";

// Dùng lồng bên trong ProtectedRoute
// allowedRoles: mảng các role được phép, vd ["admin", "nhanvien"]
const RoleRoute = ({ allowedRoles }) => {
  const user = useAuthStore((s) => s.user);

  if (!user) return null; // ProtectedRoute đã lo việc redirect nếu chưa login

  if (!allowedRoles.includes(user.role)) {
    // Đã đăng nhập nhưng không đủ quyền → về trang chủ
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

export default RoleRoute;
