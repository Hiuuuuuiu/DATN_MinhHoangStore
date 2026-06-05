import { BrowserRouter, Route, Routes } from "react-router";
import { Toaster } from "sonner";

// Auth
import SignInPage from "./pages/SignInPage";
import SignUpPage from "./pages/SignUpPage";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import RoleRoute from "./components/auth/RoleRoute";

// Customer
import HomePage from "./pages/HomePage";
import BrandPage from "./pages/BrandPage";
import ProductsPage from "./pages/ProductsPage";
import ProductDetailPage from "./pages/ProductDetailPage";
import OrdersPage from "./pages/OrdersPage";
import AccountPage from "./pages/AccountPage";
import CheckoutPage from "./pages/CheckoutPage";
import VNPayReturnPage from "./pages/VNPayReturnPage";

// Admin
import AdminLayout from "./components/admin/AdminLayout";
import AdminDashboardPage from "./pages/admin/DashboardPage";
import AdminProductsPage from "./pages/admin/ProductsPage";
import BrandsPage from "./pages/admin/BrandsPage";
import UsersPage from "./pages/admin/UsersPage";
import CouponsPage from "./pages/admin/CouponsPage";
import ApplyCouponPage from "./pages/admin/ApplyCouponPage";
import ReviewsPage from "./pages/admin/ReviewsPage";
import AdminOrdersPage from "./pages/admin/OrdersPage";
import BannerPage from "./pages/admin/BannerPage";
import AdminChatPage from "./pages/admin/ChatPage";           // ← MỚI

// Socket & Chat
import SocketProvider from "./components/SocketProvider";    // ← MỚI
import ChatWidget from "./components/chat/ChatWidget";       // ← MỚI

function App() {
  return (
    <>
      <Toaster richColors position="top-right" />
      <BrowserRouter>
        {/* SocketProvider bao toàn bộ — tự connect/disconnect theo auth state */}
        <SocketProvider>
          <Routes>
            {/* Public */}
            <Route path="/" element={<HomePage />} />
            <Route path="/signin" element={<SignInPage />} />
            <Route path="/signup" element={<SignUpPage />} />
            <Route path="/brands/:slug" element={<BrandPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/products/:slug" element={<ProductDetailPage />} />
            <Route path="/orders" element={<OrdersPage />} />

            {/* VNPay return */}
            <Route path="/payment/vnpay-return" element={<VNPayReturnPage />} />

            {/* Protected (user) */}
            <Route element={<ProtectedRoute />}>
              <Route path="/account" element={<AccountPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
            </Route>

            {/* Admin */}
            <Route element={<ProtectedRoute />}>
              <Route element={<RoleRoute allowedRoles={["admin", "nhanvien"]} />}>
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminDashboardPage />} />
                  <Route path="products" element={<AdminProductsPage />} />
                  <Route path="brands" element={<BrandsPage />} />
                  <Route path="users" element={<UsersPage />} />
                  <Route path="coupons" element={<CouponsPage />} />
                  <Route path="coupons/apply" element={<ApplyCouponPage />} />
                  <Route path="reviews" element={<ReviewsPage />} />
                  <Route path="orders" element={<AdminOrdersPage />} />
                  <Route path="banners" element={<BannerPage />} />
                  <Route path="chat" element={<AdminChatPage />} />   {/* ← MỚI */}
                </Route>
              </Route>
            </Route>
          </Routes>

          {/* Chat widget nổi — chỉ hiển thị cho customer */}
          <ChatWidget />
        </SocketProvider>
      </BrowserRouter>
    </>
  );
}

export default App;
