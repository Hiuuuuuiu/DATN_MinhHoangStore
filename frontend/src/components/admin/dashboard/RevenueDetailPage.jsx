import { useState, useEffect, useMemo } from "react";
import { ArrowLeft, Download, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { orderService } from "@/services/orderService";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import {
  fmt, today, PERIODS, STATUS_TABS, STATUS_LABEL, STATUS_VARIANT,
  periodToParams, periodToDateRange, downloadBlob,
} from "./dashboardUtils";

export function RevenueDetailPage({ period, customFrom, customTo, onBack }) {
  const [data,       setData]       = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [search,     setSearch]     = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page,       setPage]       = useState(1);
  const [exporting,  setExporting]  = useState(false);

  const periodLabel = PERIODS.find((p) => p.value === period)?.label ?? period;

  const dateRange = useMemo(() => {
    if (period === "custom") return `${customFrom} → ${customTo}`;
    const now = new Date();
    const s   = new Date(now);
    if (period === "today") return new Date().toLocaleDateString("vi-VN");
    if (period === "7d")    { s.setDate(now.getDate() - 7);  return `${s.toLocaleDateString("vi-VN")} → ${now.toLocaleDateString("vi-VN")}`; }
    if (period === "30d")   { s.setDate(now.getDate() - 30); return `${s.toLocaleDateString("vi-VN")} → ${now.toLocaleDateString("vi-VN")}`; }
    if (period === "year")  { s.setFullYear(now.getFullYear(), 0, 1); return `${s.toLocaleDateString("vi-VN")} → ${now.toLocaleDateString("vi-VN")}`; }
    return "Tất cả thời gian";
  }, [period, customFrom, customTo]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const { fromStr, toStr } = periodToDateRange(period, customFrom, customTo);

        const [statsRes, ordersRes] = await Promise.all([
          orderService.getRevenue(periodToParams(period, customFrom, customTo)),
          // getRevenueDetail luôn loại cancelled+cancel_requested khỏi doanh thu
          // Nếu user muốn xem đơn hủy → dùng getAll với status filter riêng
          (statusFilter === "cancelled" || statusFilter === "cancel_requested")
            ? orderService.getAll({
                page, limit: 50, status: statusFilter,
                ...(fromStr ? { from: fromStr, to: toStr } : {}),
              })
            : fromStr
              ? orderService.getRevenueDetail({
                  from: fromStr, to: toStr, page, limit: 50,
                  ...(statusFilter !== "all" ? { status: statusFilter } : {}),
                })
              : orderService.getAll({
                  page, limit: 50,
                  excludeStatus: "cancelled,cancel_requested",
                  ...(statusFilter !== "all" ? { status: statusFilter } : {}),
                }),
        ]);
        setData({ stats: statsRes, orders: ordersRes });
      } catch {
        toast.error("Lỗi tải dữ liệu");
      } finally {
        setLoading(false);
      }
    })();
  }, [period, customFrom, customTo, page, statusFilter]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await orderService.exportExcel(periodToParams(period, customFrom, customTo));
      downloadBlob(blob, `doanh-thu-${period}-${today()}.xlsx`);
      toast.success("Xuất Excel thành công!");
    } catch {
      toast.error("Lỗi xuất file");
    } finally {
      setExporting(false);
    }
  };

  const summary = data?.stats?.summary || {};
  const orders  = data?.orders?.orders || data?.orders?.docs || [];
  const total   = data?.orders?.total  || 0;

  const filtered = orders.filter((o) => {
    const matchSearch = !search ||
      o.orderCode?.toLowerCase().includes(search.toLowerCase()) ||
      o.user?.displayName?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || o.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="size-8 rounded-xl border-[2px] border-border/50 flex items-center justify-center hover:bg-muted transition-colors cursor-pointer"
          >
            <ArrowLeft className="size-4" />
          </button>
          <div>
            <h1 className="text-lg font-bold">Chi tiết doanh thu</h1>
            <p className="text-xs text-muted-foreground">
              Đơn hàng đã hoàn thành &amp; đang xử lý trong kỳ · {dateRange}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
            <RefreshCw className="size-3.5" /> Làm mới
          </Button>
          <Button size="sm" onClick={handleExport} disabled={exporting}>
            <Download className="size-3.5" />
            {exporting ? "Đang xuất..." : "Xuất Excel"}
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Tổng đơn",      value: loading ? "—" : total },
          { label: "Tổng doanh thu", value: loading ? "—" : fmt(summary.totalRevenue) },
          { label: "Kỳ báo cáo",    value: periodLabel },
        ].map((c) => (
          <div key={c.label} className="rounded-2xl border border-border/40 p-4 shadow-glow">
            <p className="text-xs text-muted-foreground mb-1">{c.label}</p>
            <p className="text-xl font-bold">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Search + Status Tabs */}
      <div className="rounded-2xl border border-border/40 shadow-glow p-3 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <Input
            placeholder="Tìm mã đơn, khách hàng..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
        </div>
        <div className="flex overflow-x-auto gap-1">
          {STATUS_TABS.map((t) => (
            <button
              key={t.value}
              onClick={() => { setStatusFilter(t.value); setPage(1); }}
              className={`px-3 py-1.5 text-xs whitespace-nowrap font-medium rounded-lg transition-colors cursor-pointer
                ${statusFilter === t.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border/40 shadow-glow overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>MÃ ĐƠN</TableHead>
              <TableHead>KHÁCH HÀNG</TableHead>
              <TableHead>SẢN PHẨM</TableHead>
              <TableHead>NGÀY ĐẶT</TableHead>
              <TableHead className="text-right">TỔNG TIỀN</TableHead>
              <TableHead>THANH TOÁN</TableHead>
              <TableHead>TRẠNG THÁI</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 7 }).map((_, j) => (
                    <TableCell key={j}><div className="h-4 bg-muted animate-pulse rounded" /></TableCell>
                  ))}
                </TableRow>
              ))
              : filtered.length === 0
                ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                      Không có đơn hàng
                    </TableCell>
                  </TableRow>
                )
                : filtered.map((o) => (
                  <TableRow key={o._id} className="hover:bg-muted/30">
                    <TableCell className="font-mono text-xs font-medium">{o.orderCode}</TableCell>
                    <TableCell>
                      <div>
                        <p className="text-sm font-medium">{o.user?.displayName || "—"}</p>
                        <p className="text-xs text-muted-foreground">{o.user?.email || ""}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-0.5 max-w-[200px]">
                        {o.items?.slice(0, 2).map((item, i) => (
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
                        {(o.items?.length || 0) > 2 && (
                          <p className="text-xs text-violet-500">+{o.items.length - 2} sản phẩm khác</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(o.createdAt).toLocaleString("vi-VN")}
                    </TableCell>
                    <TableCell className="text-right font-semibold">{fmt(o.total)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground uppercase">
                      {o.paymentMethod}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[o.status]}>{STATUS_LABEL[o.status]}</Badge>
                    </TableCell>
                  </TableRow>
                ))
            }
          </TableBody>
        </Table>

        {total > 50 && (
          <div className="flex items-center justify-between p-3 border-t border-border/40">
            <p className="text-xs text-muted-foreground">{total} đơn hàng</p>
            <div className="flex gap-1">
              <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>←</Button>
              <Button size="sm" variant="outline" disabled={orders.length < 50} onClick={() => setPage((p) => p + 1)}>→</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
