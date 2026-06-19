import { useState } from "react";
import { Search, Printer, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { orderService } from "@/services/orderService";
import { useAdminData } from "@/hooks/useAdminData";
import { AdminTable } from "@/components/admin/AdminTable";
import { TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { STATUS_LABEL as statusLabel, STATUS_VARIANT as statusVariant } from "@/components/admin/dashboard/dashboardUtils";

const nextStatuses = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["shipping", "cancelled"],
  shipping: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
  cancel_requested: [],
};
const fmt = (n) => n?.toLocaleString("vi-VN") + "đ";
const fmtDate = (d) =>
  d ? new Date(d).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

function OrderDetail({ order, onStatusChange }) {
  const [updating, setUpdating] = useState(false);
  const nexts = nextStatuses[order.status] || [];
  const isCancelRequested = order.status === "cancel_requested";

  // Confirm modal state
  const [confirmState, setConfirmState] = useState({
    open: false,
    title: "",
    description: "",
    variant: "warning",
    confirmLabel: "Xác nhận",
    action: null,
  });

  const openConfirm = ({ title, description, variant = "warning", confirmLabel = "Xác nhận", action }) => {
    setConfirmState({ open: true, title, description, variant, confirmLabel, action });
  };

  const closeConfirm = () => setConfirmState((s) => ({ ...s, open: false }));

  const handleConfirmAction = async () => {
    if (!confirmState.action) return;
    setUpdating(true);
    try {
      await confirmState.action();
      onStatusChange();
    } catch {
      toast.error("Lỗi cập nhật trạng thái");
    } finally {
      setUpdating(false);
      closeConfirm();
    }
  };

  const handleUpdate = (newStatus) => {
    const isCancel = newStatus === "cancelled";
    openConfirm({
      title: `Cập nhật trạng thái`,
      description: `Chuyển đơn sang "${statusLabel[newStatus]}"?`,
      variant: isCancel ? "danger" : "info",
      confirmLabel: isCancel ? "Huỷ đơn" : "Xác nhận",
      action: async () => {
        await orderService.updateStatus(order._id, { status: newStatus });
        toast.success("Cập nhật thành công!");
      },
    });
  };

  const handleApproveCancel = () => {
    openConfirm({
      title: "Duyệt yêu cầu huỷ đơn",
      description: "Đơn hàng sẽ chuyển sang trạng thái Đã huỷ. Hành động này không thể hoàn tác.",
      variant: "danger",
      confirmLabel: "Duyệt huỷ",
      action: async () => {
        await orderService.approveCancel(order._id);
        toast.success("Đã duyệt huỷ đơn hàng!");
      },
    });
  };

  const handleRejectCancel = () => {
    openConfirm({
      title: "Từ chối yêu cầu huỷ",
      description: "Đơn sẽ trở về trạng thái Chờ xác nhận.",
      variant: "warning",
      confirmLabel: "Từ chối",
      action: async () => {
        await orderService.rejectCancel(order._id);
        toast.success("Đã từ chối yêu cầu huỷ!");
      },
    });
  };

  const handlePrint = () => {
    const w = window.open("", "_blank");
    w.document.write(`
      <html><head><title>Đơn hàng ${order.orderCode}</title>
      <style>body{font-family:sans-serif;padding:20px;max-width:600px;margin:0 auto}
      table{width:100%;border-collapse:collapse}td,th{border:1px solid #ddd;padding:8px;text-align:left}
      th{background:#f5f5f5}.total{font-size:18px;font-weight:bold}</style></head><body>
      <h2>📱 Minh Hoang Store — Đơn hàng ${order.orderCode}</h2>
      <p><b>Khách hàng:</b> ${order.user?.displayName} — ${order.shippingAddress?.phone}</p>
      <p><b>Địa chỉ:</b> ${order.shippingAddress?.detail}, ${order.shippingAddress?.ward}, ${order.shippingAddress?.district}, ${order.shippingAddress?.province}</p>
      <table><thead><tr><th>Sản phẩm</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead>
      <tbody>${order.items.map(i => `<tr><td>${i.name} (${i.color}/${i.storage})</td><td>${i.quantity}</td><td>${i.price.toLocaleString("vi-VN")}đ</td><td>${(i.price*i.quantity).toLocaleString("vi-VN")}đ</td></tr>`).join("")}
      </tbody></table>
      <p>Phí ship: ${order.shippingFee?.toLocaleString("vi-VN")}đ</p>
      ${order.discount > 0 ? `<p>Giảm giá: -${order.discount?.toLocaleString("vi-VN")}đ</p>` : ""}
      <p class="total">Tổng cộng: ${order.total?.toLocaleString("vi-VN")}đ</p>
      </body></html>`);
    w.document.close(); w.print();
  };

  return (
    <>
      <div className="space-y-5">
        {/* Trạng thái */}
        <div className="flex items-center justify-between">
          <Badge variant={statusVariant[order.status]} className="text-sm px-3 py-1">{statusLabel[order.status]}</Badge>
          <div className="flex gap-2">
            {isCancelRequested ? (
              <>
                <Button size="sm" variant="destructive" onClick={handleApproveCancel} disabled={updating}>
                  ✓ Duyệt huỷ đơn
                </Button>
                <Button size="sm" variant="outline" onClick={handleRejectCancel} disabled={updating}>
                  ✗ Từ chối huỷ
                </Button>
              </>
            ) : (
              nexts.map(s => (
                <Button key={s} size="sm" variant={s === "cancelled" ? "destructive" : "default"} onClick={() => handleUpdate(s)} disabled={updating}>
                  → {statusLabel[s]}
                </Button>
              ))
            )}
            <Button size="sm" variant="outline" onClick={handlePrint}>
              <Printer className="size-3.5" /> In đơn
            </Button>
          </div>
        </div>

        {/* Hiển thị lý do yêu cầu huỷ nếu có */}
        {isCancelRequested && order.cancelRequestReason && (
          <div className="p-3 rounded-lg bg-orange-50 border border-orange-200 text-sm text-orange-700">
            <span className="font-semibold">Lý do khách yêu cầu huỷ: </span>
            {order.cancelRequestReason}
          </div>
        )}

        {/* Thông tin khách */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase text-muted-foreground">Khách hàng</p>
            <p className="font-medium">{order.user?.displayName}</p>
            <p className="text-muted-foreground">{order.user?.email}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase text-muted-foreground">Giao đến</p>
            <p className="font-medium">{order.shippingAddress?.fullName} — {order.shippingAddress?.phone}</p>
            <p className="text-muted-foreground text-xs">
              {order.shippingAddress?.detail}, {order.shippingAddress?.ward},<br/>
              {order.shippingAddress?.district}, {order.shippingAddress?.province}
            </p>
          </div>
        </div>

        {/* Sản phẩm */}
        <div>
          <p className="text-xs font-semibold uppercase text-muted-foreground mb-2">Sản phẩm</p>
          <div className="space-y-2">
            {order.items.map((item, i) => (
              <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-muted/40">
                {item.thumbnail && <img src={item.thumbnail} alt="" className="h-10 w-10 object-cover rounded" />}
                <div className="flex-1">
                  <p className="text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{item.color} / {item.storage} × {item.quantity}</p>
                </div>
                <p className="text-sm font-medium">{fmt(item.price * item.quantity)}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Tổng tiền */}
        <div className="border-t pt-3 space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Tạm tính</span><span>{fmt(order.subtotal)}</span></div>
          {order.discount > 0 && <div className="flex justify-between text-green-600"><span>Giảm giá</span><span>-{fmt(order.discount)}</span></div>}
          <div className="flex justify-between"><span className="text-muted-foreground">Phí ship</span><span>{fmt(order.shippingFee)}</span></div>
          <div className="flex justify-between font-bold text-base pt-1 border-t">
            <span>Tổng cộng</span><span className="text-primary">{fmt(order.total)}</span>
          </div>
        </div>

        {/* Thanh toán */}
        <div className="text-sm text-muted-foreground">
          <span className="font-medium">Thanh toán: </span>
          {order.paymentMethod?.toUpperCase()} —{" "}
          <Badge variant={order.paymentStatus === "paid" ? "success" : "warning"} className="text-xs">
            {order.paymentStatus === "paid" ? "Đã thanh toán" : "Chưa thanh toán"}
          </Badge>
        </div>

        {/* Mốc thời gian */}
        <div className="border-t pt-3 space-y-1 text-sm">
          <p className="text-xs font-semibold uppercase text-muted-foreground mb-2">Lịch sử trạng thái</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <span className="text-muted-foreground">🕐 Đặt hàng</span>
            <span className="font-medium">{fmtDate(order.createdAt)}</span>
            {order.confirmedAt && <>
              <span className="text-muted-foreground">✅ Xác nhận đơn</span>
              <span className="font-medium">{fmtDate(order.confirmedAt)}</span>
            </>}
            {order.shippedAt && <>
              <span className="text-muted-foreground">🚚 Bắt đầu giao</span>
              <span className="font-medium">{fmtDate(order.shippedAt)}</span>
            </>}
            {order.deliveredAt && <>
              <span className="text-muted-foreground">📦 Đã giao xong</span>
              <span className="font-medium">{fmtDate(order.deliveredAt)}</span>
            </>}
            {order.cancelRequestedAt && <>
              <span className="text-muted-foreground">⚠️ Yêu cầu huỷ</span>
              <span className="font-medium">{fmtDate(order.cancelRequestedAt)}</span>
            </>}
            {order.cancelledAt && <>
              <span className="text-muted-foreground">❌ Đã huỷ</span>
              <span className="font-medium">{fmtDate(order.cancelledAt)}</span>
            </>}
          </div>
        </div>
      </div>

      {/* Confirm Modal */}
      <ConfirmModal
        open={confirmState.open}
        onClose={closeConfirm}
        onConfirm={handleConfirmAction}
        title={confirmState.title}
        description={confirmState.description}
        variant={confirmState.variant}
        confirmLabel={confirmState.confirmLabel}
        loading={updating}
      />
    </>
  );
}

export default function OrdersPage() {
  const { data, total, totalPages, loading, params, updateParams, setPage, refetch } = useAdminData(
    orderService.getAll, { status: "", from: "", to: "" }
  );
  const [search, setSearch]   = useState("");
  const [selected, setSelected] = useState(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo,   setDateTo]   = useState("");

  const handleRowClick = async (order) => {
    try {
      const full = await orderService.getById(order._id);
      setSelected(full);
    } catch (err) {
      toast.error("Lỗi tải đơn hàng");
    }
  };

  const applyDateFilter = () => {
    updateParams({ from: dateFrom || undefined, to: dateTo || undefined, page: 1 });
  };

  const clearDateFilter = () => {
    setDateFrom("");
    setDateTo("");
    updateParams({ from: undefined, to: undefined, page: 1 });
  };

  return (
    <>
      <AdminTable
        title="Đơn hàng"
        actions={
          <>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input
                placeholder="Tìm mã đơn..."
                className="pl-8 h-8 w-44"
                value={search}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={e => e.key === "Enter" && updateParams({ search })}
              />
            </div>
            <Select
              value={params.status || "all"}
              onValueChange={v => updateParams({ status: v === "all" ? "" : v })}
            >
              <SelectTrigger className="h-8 w-40 "><SelectValue placeholder="Tất cả trạng thái" /></SelectTrigger>
              <SelectContent >
                <SelectItem value="all">Tất cả</SelectItem>
                {Object.entries(statusLabel).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
            {/* Date range filter */}
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                className="h-8 text-sm border border-border/70 rounded-lg px-2 bg-background focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              <span className="text-muted-foreground text-xs">→</span>
              <input
                type="date"
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
                className="h-8 text-sm border border-border/70 rounded-lg px-2 bg-background focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs" onClick={applyDateFilter}>
                Lọc
              </Button>
              {(params.from || params.to) && (
                <Button size="sm" variant="ghost" className="h-8 px-2 text-xs text-muted-foreground" onClick={clearDateFilter}>
                  ✕
                </Button>
              )}
            </div>
          </>
        }
        columns={[
          { key: "code", label: "Mã đơn" },
          { key: "customer", label: "Khách hàng" },
          { key: "products", label: "Sản phẩm" },
          { key: "total", label: "Tổng tiền" },
          { key: "payment", label: "Thanh toán" },
          { key: "status", label: "Trạng thái" },
          { key: "date", label: "Ngày đặt" },
        ]}
        data={data}
        total={total}
        totalPages={totalPages}
        page={params.page}
        onPageChange={setPage}
        loading={loading}
        emptyMessage="Chưa có đơn hàng nào"
        renderRow={(order) => (
          <TableRow key={order._id} className="cursor-pointer" onClick={() => handleRowClick(order)}>
            <TableCell><p className="font-mono text-xs font-bold">{order.orderCode}</p></TableCell>
            <TableCell>
              <p className="text-sm font-medium">{order.user?.displayName}</p>
              <p className="text-xs text-muted-foreground">{order.user?.email}</p>
            </TableCell>
            <TableCell>
              <div className="space-y-0.5 max-w-[200px]">
                {order.items?.slice(0, 2).map((item, i) => (
                  <p key={i} className="text-xs text-slate-700 truncate">
                    <span className="font-medium">{item.name}</span>
                    {(item.color || item.storage) && (
                      <span className="text-muted-foreground ml-1">
                        ({[item.color, item.storage].filter(Boolean).join(" / ")})
                      </span>
                    )}
                    <span className="text-muted-foreground ml-1">×{item.quantity}</span>
                  </p>
                ))}
                {(order.items?.length || 0) > 2 && (
                  <p className="text-xs text-violet-500">+{order.items.length - 2} sản phẩm khác</p>
                )}
              </div>
            </TableCell>
            <TableCell className="font-medium text-sm">{fmt(order.total)}</TableCell>
            <TableCell className="text-xs uppercase">{order.paymentMethod}</TableCell>
            <TableCell><Badge variant={statusVariant[order.status]}>{statusLabel[order.status]}</Badge></TableCell>
            <TableCell className="text-xs text-muted-foreground">
              {new Date(order.createdAt).toLocaleDateString("vi-VN")}
            </TableCell>
          </TableRow>
        )}
      />

      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Đơn hàng {selected?.orderCode}</DialogTitle>
          </DialogHeader>
          {selected && (
            <OrderDetail
              order={selected}
              onStatusChange={() => { refetch(); setSelected(null); }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
