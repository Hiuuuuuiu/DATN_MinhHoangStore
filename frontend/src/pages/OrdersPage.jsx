import { useState, useEffect } from "react";
import { Package, ChevronRight, Calendar, Hash, CheckCircle2, Truck, XCircle, Clock } from "lucide-react";
import { Link } from "react-router";
import Navbar from "@/components/home/Navbar";
import Footer from "@/components/home/Footer";
import SearchModal from "@/components/home/SearchModal";
import CartModal from "@/components/home/CartModal";
import GuestCartDrawer from "@/components/home/GuestCartDrawer";
import OrderDetailModal from "@/components/order/OrderDetailModal";
import { useAuthStore } from "@/stores/useAuthStore";
import { useCartStore } from "@/stores/useCartStore";
import { orderService } from "@/services/orderService";

const STATUS_MAP = {
  pending:          { label: "Chờ xác nhận",        color: "#f59e0b", bg: "#fef3c7" },
  confirmed:        { label: "Đã xác nhận",          color: "#3b82f6", bg: "#dbeafe" },
  shipping:         { label: "Đang vận chuyển",      color: "#8b5cf6", bg: "#ede9fe" },
  delivered:        { label: "Đã nhận hàng",         color: "#10b981", bg: "#d1fae5" },
  cancelled:        { label: "Đã hủy",               color: "#ef4444", bg: "#fee2e2" },
  cancel_requested: { label: "Chờ xác nhận hủy",    color: "#f97316", bg: "#ffedd5" },
};

const TAB_OPTIONS = [
  { value: "",                label: "Tất cả" },
  { value: "pending",         label: "Chờ xác nhận" },
  { value: "cancel_requested",label: "Chờ xác nhận hủy" },
  { value: "confirmed",       label: "Đã xác nhận" },
  { value: "shipping",        label: "Đang vận chuyển" },
  { value: "delivered",       label: "Đã nhận hàng" },
  { value: "cancelled",       label: "Đã hủy" },
];

const formatPrice = (n) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);

const formatDate = (d) =>
  new Date(d).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

const formatDateTime = (d) =>
  d
    ? new Date(d).toLocaleString("vi-VN", {
        day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit",
      })
    : null;

function OrderTimestampHint({ order }) {
  const lines = [];
  if (order.confirmedAt)
    lines.push({ icon: <CheckCircle2 size={11} color="#3b82f6" />, label: "Xác nhận", time: order.confirmedAt });
  if (order.shippedAt)
    lines.push({ icon: <Truck size={11} color="#8b5cf6" />, label: "Bắt đầu giao", time: order.shippedAt });
  if (order.deliveredAt)
    lines.push({ icon: <CheckCircle2 size={11} color="#10b981" />, label: "Đã giao", time: order.deliveredAt });
  if (order.cancelledAt)
    lines.push({ icon: <XCircle size={11} color="#ef4444" />, label: "Đã hủy", time: order.cancelledAt });
  if (order.cancelRequestedAt && order.status === "cancel_requested")
    lines.push({ icon: <Clock size={11} color="#f97316" />, label: "Yêu cầu hủy", time: order.cancelRequestedAt });
  if (lines.length === 0) return null;
  const last = lines[lines.length - 1];
  return (
    <div className="flex items-center gap-1 mt-0.5">
      {last.icon}
      <span className="text-xs text-slate-400">{last.label}: {formatDateTime(last.time)}</span>
    </div>
  );
}

export default function OrdersPage() {
  const { accessToken, user, refresh, fetchMe } = useAuthStore();
  const { cartOpen, openCart, closeCart } = useCartStore();
  const isLoggedIn = !!accessToken;

  const [initializing,    setInitializing]    = useState(true);
  const [searchOpen,      setSearchOpen]       = useState(false);
  const [activeTab,       setActiveTab]        = useState("");
  const [orders,          setOrders]           = useState([]);
  const [loading,         setLoading]          = useState(true);
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  useEffect(() => {
    const init = async () => {
      if (!accessToken) { try { await refresh(); } catch (_) {} }
      if (accessToken && !user) await fetchMe();
      setInitializing(false);
    };
    init();
  }, []);

  const fetchOrders = () => {
    if (!accessToken) return;
    setLoading(true);
    const params = activeTab ? { status: activeTab, limit: 50 } : { limit: 50 };
    orderService
      .getMy(params)
      .then((data) => setOrders(data.orders || data || []))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchOrders(); }, [accessToken, activeTab]);

  // Cập nhật order trong list sau khi hủy thành công từ modal
  const handleOrderCancelled = (updatedOrder) => {
    setOrders((prev) =>
      prev.map((o) =>
        o._id === updatedOrder._id ? { ...o, status: updatedOrder.status, cancelReason: updatedOrder.cancelReason } : o
      )
    );
  };

  return (
    <div className="min-h-screen bg-[#f5f5f7]">
      <Navbar
        initializing={initializing}
        heroBannerHeight={null}
        fixedTop
        onSearchOpen={() => setSearchOpen(true)}
        onCartOpen={openCart}
      />
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      {isLoggedIn
        ? <CartModal open={cartOpen} onClose={closeCart} />
        : <GuestCartDrawer open={cartOpen} onClose={closeCart} />
      }

      <div style={{ paddingTop: 136 }} className="pb-16">
        <div className="w-[80%] mx-auto">
          <h1 className="text-2xl font-black text-slate-900 mb-6">Đơn hàng của tôi</h1>

          {/* Tabs */}
          <div className="bg-white rounded-2xl mb-4 flex overflow-x-auto" style={{ scrollbarWidth: "none" }}>
            {TAB_OPTIONS.map((tab) => (
              <button
                key={tab.value}
                onClick={() => setActiveTab(tab.value)}
                className="flex-shrink-0 px-5 py-4 text-base font-semibold transition-colors border-b-2 cursor-pointer"
                style={{
                  borderBottomColor: activeTab === tab.value ? "#7c3aed" : "transparent",
                  color: activeTab === tab.value ? "#7c3aed" : "#64748b",
                  background: "transparent",
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Not logged in */}
          {!isLoggedIn && !initializing && (
            <div className="bg-white rounded-2xl p-12 text-center">
              <Package size={48} className="mx-auto mb-4 text-slate-300" />
              <p className="text-slate-600 font-semibold mb-2">Bạn chưa đăng nhập</p>
              <p className="text-slate-400 text-base mb-6">Đăng nhập để xem lịch sử đơn hàng</p>
              <Link
                to="/signin"
                className="inline-block px-6 py-3 rounded-lg text-white text-base font-bold transition-all duration-200 hover:-translate-y-px hover:shadow-lg active:translate-y-0.5"
                style={{ background: "#7c3aed" }}
              >
                Đăng nhập
              </Link>
            </div>
          )}

          {/* Loading */}
          {isLoggedIn && loading && (
            <div className="flex flex-col gap-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-white rounded-2xl p-5 animate-pulse h-28" />
              ))}
            </div>
          )}

          {/* Empty */}
          {isLoggedIn && !loading && orders.length === 0 && (
            <div className="bg-white rounded-2xl p-12 text-center">
              <Package size={48} className="mx-auto mb-4 text-slate-300" />
              <p className="text-slate-600 font-semibold mb-1">Chưa có đơn hàng nào</p>
              <p className="text-slate-400 text-base mb-6">
                {activeTab ? "Không có đơn hàng ở trạng thái này" : "Bạn chưa đặt đơn hàng nào"}
              </p>
              <Link
                to="/"
                className="inline-block px-6 py-3 rounded-lg text-white text-base font-bold transition-all duration-200 hover:-translate-y-px hover:shadow-lg active:translate-y-0.5"
                style={{ background: "#7c3aed" }}
              >
                Mua sắm ngay
              </Link>
            </div>
          )}

          {/* Order list */}
          {isLoggedIn && !loading && orders.length > 0 && (
            <div className="flex flex-col gap-3">
              {orders.map((order) => {
                const status    = STATUS_MAP[order.status] || { label: order.status, color: "#64748b", bg: "#f1f5f9" };
                const firstItem = order.items?.[0];
                const moreCount = (order.items?.length || 1) - 1;

                return (
                  <div key={order._id} className="bg-white rounded-2xl overflow-hidden">
                    {/* Header */}
                    <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100">
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <Hash size={11} />
                          <span className="font-bold text-slate-700">
                            {order.orderCode || order._id?.slice(-8).toUpperCase()}
                          </span>
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar size={11} />
                          {formatDate(order.createdAt)}
                        </span>
                      </div>
                      <span
                        className="text-xs font-bold px-3 py-1 rounded-full"
                        style={{ color: status.color, background: status.bg }}
                      >
                        {status.label}
                      </span>
                    </div>
                    <div className="px-5 pb-2">
                      <OrderTimestampHint order={order} />
                    </div>

                    {/* Item preview */}
                    <div className="px-5 py-4 flex items-center gap-4">
                      {firstItem && (
                        <>
                          <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 bg-slate-50">
                            <img
                              src={firstItem.thumbnail || "/placeholder.png"}
                              alt={firstItem.name}
                              className="w-full h-full object-cover"
                              onError={(e) => { e.target.src = "/placeholder.png"; }}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-base font-semibold text-slate-800 line-clamp-1">{firstItem.name}</p>
                            {/* Color + Storage */}
                            <div className="flex flex-wrap gap-1 mt-0.5">
                              {firstItem.color && (
                                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                                  {firstItem.color}
                                </span>
                              )}
                              {firstItem.storage && (
                                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                                  {firstItem.storage}
                                </span>
                              )}
                            </div>
                            <p className="text-base text-slate-500 mt-0.5">
                              {formatPrice(firstItem.price)} × {firstItem.quantity}
                            </p>
                            {moreCount > 0 && (
                              <p className="text-base text-violet-500 font-semibold mt-0.5">
                                +{moreCount} sản phẩm khác
                              </p>
                            )}
                          </div>
                        </>
                      )}
                      <div className="flex flex-col items-end gap-2 flex-shrink-0">
                        <p className="text-base font-black text-slate-900">
                          {formatPrice(order.total ?? 0)}
                        </p>
                        <button
                          onClick={() => setSelectedOrderId(order._id)}
                          className="flex items-center gap-1 text-base font-semibold text-violet-600 hover:text-violet-800 transition-colors cursor-pointer"
                        >
                          Xem chi tiết <ChevronRight size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Hủy đơn — chỉ có trong modal chi tiết */}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <Footer />

      {/* Detail modal */}
      {selectedOrderId && (
        <OrderDetailModal
          orderId={selectedOrderId}
          onClose={() => setSelectedOrderId(null)}
          onOrderCancelled={handleOrderCancelled}
        />
      )}
    </div>
  );
}
