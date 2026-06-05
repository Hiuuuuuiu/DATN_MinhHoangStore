import { useState, useEffect } from "react";
import { Link } from "react-router";
import {
  X, Package, MapPin, CreditCard, Hash, Calendar,
  Truck, CheckCircle2, Clock, XCircle, AlertTriangle,
  ChevronRight, Loader2,
} from "lucide-react";
import { orderService } from "@/services/orderService";
import { toast } from "sonner";
import { formatPrice } from "@/lib/priceUtils";

// ── Constants ─────────────────────────────────────────────────────────────────
const STATUS_MAP = {
  pending:          { label: "Chờ xác nhận",        color: "#f59e0b", bg: "#fef3c7", Icon: Clock },
  confirmed:        { label: "Đã xác nhận",          color: "#3b82f6", bg: "#dbeafe", Icon: CheckCircle2 },
  shipping:         { label: "Đang vận chuyển",      color: "#8b5cf6", bg: "#ede9fe", Icon: Truck },
  delivered:        { label: "Đã nhận hàng",         color: "#10b981", bg: "#d1fae5", Icon: CheckCircle2 },
  cancelled:        { label: "Đã hủy",               color: "#ef4444", bg: "#fee2e2", Icon: XCircle },
  cancel_requested: { label: "Chờ xác nhận hủy",    color: "#f97316", bg: "#ffedd5", Icon: AlertTriangle },
};

const TIMELINE = [
  { key: "pending",   label: "Đặt hàng",        tsKey: "createdAt" },
  { key: "confirmed", label: "Xác nhận",         tsKey: "confirmedAt" },
  { key: "shipping",  label: "Đang vận chuyển",  tsKey: "shippedAt" },
  { key: "delivered", label: "Đã nhận hàng",     tsKey: "deliveredAt" },
];

const STATUS_ORDER = ["pending", "confirmed", "shipping", "delivered"];

const CANCEL_REASONS = [
  "Tôi muốn thay đổi địa chỉ giao hàng",
  "Tôi muốn thay đổi sản phẩm / biến thể",
  "Tôi tìm được nơi mua rẻ hơn",
  "Tôi đặt nhầm sản phẩm",
  "Tôi không còn nhu cầu mua nữa",
  "Khác",
];

const formatDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

// ── Sub-components ─────────────────────────────────────────────────────────────

function InfoRow({ label, value, valueClass = "" }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
      <span className="text-sm text-slate-500">{label}</span>
      <span className={`text-sm font-semibold text-slate-800 text-right max-w-[60%] ${valueClass}`}>
        {value}
      </span>
    </div>
  );
}

function StatusTimeline({ currentStatus, order }) {
  const isCancelled        = currentStatus === "cancelled";
  const isCancelRequested  = currentStatus === "cancel_requested";
  const currentIdx         = STATUS_ORDER.indexOf(currentStatus);

  if (isCancelRequested) {
    return (
      <div className="flex items-center gap-3 p-4 rounded-xl" style={{ background: "#ffedd5" }}>
        <AlertTriangle size={22} color="#f97316" />
        <div>
          <p className="font-bold text-sm text-orange-700">Yêu cầu hủy đơn đang chờ admin xác nhận</p>
          {order.cancelRequestedAt && (
            <p className="text-xs text-orange-500 mt-0.5">Gửi lúc: {formatDate(order.cancelRequestedAt)}</p>
          )}
          {order.cancelRequestReason && (
            <p className="text-xs text-orange-600 mt-0.5">Lý do: {order.cancelRequestReason}</p>
          )}
        </div>
      </div>
    );
  }

  if (isCancelled) {
    return (
      <div className="flex items-center gap-3 p-4 rounded-xl" style={{ background: "#fee2e2" }}>
        <XCircle size={22} color="#ef4444" />
        <div>
          <p className="font-bold text-sm text-red-700">Đơn hàng đã bị hủy</p>
          {order.cancelledAt && (
            <p className="text-xs text-red-500 mt-0.5">{formatDate(order.cancelledAt)}</p>
          )}
          {order.cancelReason && (
            <p className="text-xs text-red-600 mt-0.5">Lý do: {order.cancelReason}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-0 overflow-x-auto pb-1">
      {TIMELINE.map((step, idx) => {
        const done    = idx <= currentIdx;
        const active  = idx === currentIdx;
        const isLast  = idx === TIMELINE.length - 1;
        const ts      = done ? order[step.tsKey] : null;
        return (
          <div key={step.key} className="flex items-center flex-shrink-0">
            <div className="flex flex-col items-center gap-1">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all"
                style={{
                  borderColor: done ? "#7c3aed" : "#e2e8f0",
                  background:  done ? "#7c3aed" : "#f8fafc",
                }}
              >
                {done ? (
                  <CheckCircle2 size={14} color="#fff" />
                ) : (
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                )}
              </div>
              <span
                className="text-xs font-semibold text-center whitespace-nowrap max-w-[80px]"
                style={{ color: active ? "#7c3aed" : done ? "#475569" : "#94a3b8" }}
              >
                {step.label}
              </span>
              {ts && (
                <span className="text-[10px] text-center text-slate-400 max-w-[80px] whitespace-nowrap">
                  {formatDate(ts)}
                </span>
              )}
            </div>
            {!isLast && (
              <div
                className="h-0.5 w-8 sm:w-12 mx-1 flex-shrink-0 mb-8"
                style={{ background: idx < currentIdx ? "#7c3aed" : "#e2e8f0" }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function CancelModal({ onConfirm, onClose, loading }) {
  const [selected, setSelected]     = useState("");
  const [customReason, setCustom]   = useState("");
  const isCustom = selected === "Khác";
  const finalReason = isCustom ? customReason.trim() : selected;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.45)" }}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "#fee2e2" }}>
            <AlertTriangle size={18} color="#ef4444" />
          </div>
          <div>
            <h3 className="font-black text-slate-800 text-base">Yêu cầu hủy đơn hàng</h3>
            <p className="text-xs text-slate-500 mt-0.5">Vui lòng cho biết lý do — admin sẽ xét duyệt và xác nhận</p>
          </div>
        </div>

        <div className="space-y-2 mb-4">
          {CANCEL_REASONS.map((reason) => (
            <button
              key={reason}
              onClick={() => setSelected(reason)}
              className="w-full text-left px-4 py-3 rounded-xl border-2 text-sm font-medium transition-all cursor-pointer"
              style={{
                borderColor: selected === reason ? "#7c3aed" : "#e2e8f0",
                background:  selected === reason ? "rgba(124,58,237,0.05)" : "#fff",
                color:       selected === reason ? "#7c3aed" : "#475569",
              }}
            >
              {reason}
            </button>
          ))}
        </div>

        {isCustom && (
          <textarea
            value={customReason}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="Nhập lý do hủy của bạn..."
            rows={3}
            className="w-full border-2 rounded-xl px-4 py-3 text-sm text-slate-700 outline-none resize-none mb-4 transition-colors"
            style={{ borderColor: "#e2e8f0" }}
            onFocus={(e) => (e.target.style.borderColor = "#7c3aed")}
            onBlur={(e)  => (e.target.style.borderColor = "#e2e8f0")}
          />
        )}

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl border-2 text-sm font-bold text-slate-600 border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Không hủy
          </button>
          <button
            onClick={() => finalReason && onConfirm(finalReason)}
            disabled={!finalReason || loading}
            className="flex-1 py-3 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            style={{ background: finalReason && !loading ? "#ef4444" : "#fca5a5" }}
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : null}
            Gửi yêu cầu hủy
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Modal ────────────────────────────────────────────────────────────────

export default function OrderDetailModal({ orderId, onClose, onOrderCancelled }) {
  const [order,   setOrder]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [showCancel, setShowCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!orderId) return;
    setLoading(true);
    orderService
      .getMyById(orderId)
      .then(setOrder)
      .catch(() => toast.error("Không thể tải chi tiết đơn hàng"))
      .finally(() => setLoading(false));
  }, [orderId]);

  const handleCancel = async (reason) => {
    setCancelling(true);
    try {
      const res = await orderService.cancelMy(orderId, { reason });
      setOrder(res.order);
      toast.success("Yêu cầu hủy đơn đã được gửi! Admin sẽ xác nhận trong thời gian sớm nhất.");
      setShowCancel(false);
      onOrderCancelled?.(res.order);
    } catch (err) {
      toast.error(err.response?.data?.message || "Không thể gửi yêu cầu hủy đơn");
    } finally {
      setCancelling(false);
    }
  };

  const canCancel = order && order.status === "pending";
  const isCancelRequested = order?.status === "cancel_requested";

  const status     = order ? (STATUS_MAP[order.status] || { label: order.status, color: "#64748b", bg: "#f1f5f9" }) : null;
  const firstItem  = order?.items?.[0];

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(2px)" }}
        onClick={onClose}
      >
        {/* Modal */}
        <div
          className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl"
          onClick={(e) => e.stopPropagation()}
          style={{ animation: "fadeInUp 0.2s ease" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 flex-shrink-0">
            <div className="flex items-center gap-3">
              <Package size={18} className="text-violet-600" />
              <div>
                <h2 className="font-black text-slate-800 text-base">Chi tiết đơn hàng</h2>
                {order && (
                  <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                    <Hash size={10} />
                    {order.orderCode || order._id?.slice(-8).toUpperCase()}
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X size={16} className="text-slate-500" />
            </button>
          </div>

          {/* Content */}
          <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <Loader2 size={28} className="animate-spin text-violet-500" />
                <p className="text-sm text-slate-400">Đang tải...</p>
              </div>
            ) : !order ? (
              <div className="text-center py-16 text-slate-400">Không tìm thấy đơn hàng</div>
            ) : (
              <>
                {/* Status + timeline */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Calendar size={13} className="text-slate-400" />
                      <span className="text-xs text-slate-500">Ngày đặt: {formatDate(order.createdAt)}</span>
                    </div>
                    <span
                      className="text-xs font-bold px-3 py-1 rounded-full"
                      style={{ color: status.color, background: status.bg }}
                    >
                      {status.label}
                    </span>
                  </div>
                  <StatusTimeline
                    currentStatus={order.status}
                    order={order}
                  />
                </div>

                {/* Products */}
                <div>
                  <h3 className="text-sm font-black text-slate-700 mb-3 flex items-center gap-2">
                    <Package size={13} className="text-violet-500" /> Sản phẩm
                  </h3>
                  <div className="space-y-3">
                    {order.items?.map((item, i) => (
                      <Link
                        key={i}
                        to={item.slug ? `/products/${item.slug}` : "#"}
                        className="flex gap-3 p-3 rounded-xl bg-slate-50 hover:bg-violet-50 hover:ring-1 hover:ring-violet-200 transition-all duration-200 cursor-pointer group"
                        title={item.slug ? "Xem chi tiết sản phẩm" : undefined}
                        onClick={item.slug ? undefined : (e) => e.preventDefault()}
                      >
                        <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 bg-white border border-slate-100">
                          <img
                            src={item.thumbnail || "/placeholder.png"}
                            alt={item.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => { e.target.src = "/placeholder.png"; }}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-slate-800 line-clamp-2 group-hover:text-violet-700 transition-colors">
                            {item.name}{item.storage ? ` ${item.storage}` : ""}
                          </p>
                          {/* Color & Storage */}
                          <div className="flex flex-wrap gap-1.5 mt-1">
                            {item.color && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 font-medium">
                                {item.color}
                              </span>
                            )}
                            {item.storage && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 font-medium">
                                {item.storage}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between mt-1.5">
                            <div className="flex items-center gap-2">
                              {item.strikePrice && item.strikePrice > item.price && (
                                <span className="text-xs line-through text-slate-400">
                                  {formatPrice(item.strikePrice)}
                                </span>
                              )}
                              <span className="text-sm text-violet-600 font-bold">{formatPrice(item.price)}</span>
                            </div>
                            <span className="text-xs text-slate-500">× {item.quantity}</span>
                          </div>
                        </div>
                        <div className="flex-shrink-0 text-right flex flex-col items-end justify-between">
                          <p className="text-sm font-black text-slate-800">
                            {formatPrice(item.price * item.quantity)}
                          </p>
                          {item.slug && (
                            <ChevronRight size={14} className="text-violet-400 group-hover:text-violet-600 transition-colors" />
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Grid: Customer + Payment */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Thông tin khách hàng */}
                  <div className="rounded-xl border border-slate-100 p-4">
                    <h3 className="text-sm font-black text-slate-700 mb-3 flex items-center gap-2">
                      <MapPin size={13} className="text-violet-500" /> Thông tin khách hàng
                    </h3>
                    <InfoRow label="Họ và tên" value={order.shippingAddress?.fullName} />
                    <InfoRow label="Số điện thoại" value={order.shippingAddress?.phone} />
                    <InfoRow
                      label="Địa chỉ"
                      value={[
                        order.shippingAddress?.detail,
                        order.shippingAddress?.ward,
                        order.shippingAddress?.district,
                        order.shippingAddress?.province,
                      ].filter(Boolean).join(", ")}
                    />
                    {order.note && <InfoRow label="Ghi chú" value={order.note} />}
                  </div>

                  {/* Thông tin thanh toán */}
                  <div className="rounded-xl border border-slate-100 p-4">
                    <h3 className="text-sm font-black text-slate-700 mb-3 flex items-center gap-2">
                      <CreditCard size={13} className="text-violet-500" /> Thông tin thanh toán
                    </h3>
                    <InfoRow label="Số lượng sản phẩm" value={order.items?.reduce((s, i) => s + i.quantity, 0)} />
                    <InfoRow label="Tổng tiền hàng" value={formatPrice(order.subtotal ?? 0)} />
                    {order.discount > 0 && (
                      <InfoRow
                        label="Giảm giá"
                        value={`-${formatPrice(order.discount)}`}
                        valueClass="text-green-600"
                      />
                    )}
                    <InfoRow
                      label="Phí vận chuyển"
                      value={order.shippingFee === 0 ? "Miễn phí" : formatPrice(order.shippingFee)}
                      valueClass={order.shippingFee === 0 ? "text-green-600" : ""}
                    />
                    <div className="flex items-center justify-between pt-2 mt-1 border-t border-slate-100">
                      <span className="text-sm font-black text-slate-700">Tổng số tiền</span>
                      <span className="text-base font-black text-red-500">{formatPrice(order.total ?? 0)}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1.5">
                      <span className="text-xs text-slate-500">Đã thanh toán</span>
                      <span className="text-xs font-bold text-slate-700">
                        {order.paymentStatus === "paid" ? formatPrice(order.total ?? 0) : formatPrice(0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1.5">
                      <span className="text-xs text-slate-500">Còn lại</span>
                      <span
                        className="text-xs font-bold"
                        style={{ color: order.paymentStatus === "paid" ? "#10b981" : "#ef4444" }}
                      >
                        {order.paymentStatus === "paid" ? "0đ" : formatPrice(order.total ?? 0)}
                      </span>
                    </div>
                    <div className="mt-2 pt-2 border-t border-slate-100">
                      <InfoRow
                        label="Phương thức"
                        value={order.paymentMethod?.toUpperCase()}
                      />
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer actions */}
          {!loading && order && (
            <div className="px-6 py-4 border-t border-slate-100 flex-shrink-0 flex items-center justify-between gap-3">
              {isCancelRequested ? (
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-orange-600 border-2 border-orange-200 bg-orange-50">
                  <AlertTriangle size={14} />
                  Đang chờ admin xét duyệt hủy
                </div>
              ) : canCancel ? (
                <button
                  onClick={() => setShowCancel(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-red-600 border-2 border-red-200 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <XCircle size={14} />
                  Yêu cầu hủy đơn
                </button>
              ) : (
                <div />
              )}
              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl text-sm font-bold text-white transition-all hover:-translate-y-px active:translate-y-0 cursor-pointer"
                style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}
              >
                Đóng
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Cancel sub-modal */}
      {showCancel && (
        <CancelModal
          onConfirm={handleCancel}
          onClose={() => setShowCancel(false)}
          loading={cancelling}
        />
      )}

      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </>
  );
}
