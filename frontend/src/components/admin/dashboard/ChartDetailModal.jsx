import { useState, useEffect } from "react";
import { Search, Download } from "lucide-react";
import { toast } from "sonner";
import { orderService } from "@/services/orderService";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { fmt, today, STATUS_LABEL, STATUS_VARIANT, downloadBlob } from "./dashboardUtils";

export function ChartDetailModal({ open, onClose, date }) {
  const [data,      setData]      = useState(null);
  const [loading,   setLoading]   = useState(false);
  const [search,    setSearch]    = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!open || !date) return;
    setLoading(true);
    setData(null);
    (async () => {
      try {
        const result = await orderService.getRevenueDetail({ from: date, to: date, limit: 100 });
        setData(result);
      } catch {
        toast.error("Lỗi tải chi tiết");
      } finally {
        setLoading(false);
      }
    })();
  }, [open, date]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await orderService.exportExcel({ from: date, to: date });
      downloadBlob(blob, `don-hang-${date}.xlsx`);
      toast.success("Xuất Excel thành công!");
    } catch {
      toast.error("Lỗi xuất file");
    } finally {
      setExporting(false);
    }
  };

  const allOrders = data?.orders || [];
  const totalRev  = allOrders.reduce((s, o) => s + o.total, 0);
  const orders    = allOrders.filter((o) =>
    !search ||
    o.orderCode?.toLowerCase().includes(search.toLowerCase()) ||
    o.user?.displayName?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            Chi tiết đơn hàng · {date ? new Date(date).toLocaleDateString("vi-VN") : ""}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {/* Summary */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Tổng đơn",  val: data?.total ?? allOrders.length },
              { label: "Doanh thu", val: fmt(totalRev) },
              { label: "Giá trị TB", val: allOrders.length ? fmt(Math.round(totalRev / allOrders.length)) : "—" },
            ].map((c) => (
              <div key={c.label} className="bg-muted/40 rounded-xl p-3">
                <p className="text-xs text-muted-foreground mb-0.5">{c.label}</p>
                <p className="font-bold">{c.val}</p>
              </div>
            ))}
          </div>

          {/* Search + Export */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã đơn, khách hàng..."
                className="pl-8 h-8 text-sm"
              />
            </div>
            <Button size="sm" variant="outline" onClick={handleExport} disabled={exporting}>
              <Download className="size-3.5" /> Excel
            </Button>
          </div>

          {/* Table */}
          <div className="rounded-xl border border-border/40 overflow-hidden max-h-80 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>MÃ ĐƠN</TableHead>
                  <TableHead>KHÁCH HÀNG</TableHead>
                  <TableHead>SẢN PHẨM</TableHead>
                  <TableHead className="text-right">TỔNG TIỀN</TableHead>
                  <TableHead>TRẠNG THÁI</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading
                  ? Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}>
                      {[1, 2, 3, 4, 5].map((j) => (
                        <TableCell key={j}><div className="h-4 bg-muted animate-pulse rounded" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                  : orders.length === 0
                    ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                          Không có đơn hàng
                        </TableCell>
                      </TableRow>
                    )
                    : orders.map((o) => (
                      <TableRow key={o._id}>
                        <TableCell className="font-mono text-xs">{o.orderCode}</TableCell>
                        <TableCell className="text-sm">{o.user?.displayName || "—"}</TableCell>
                        <TableCell>
                          <div className="space-y-0.5 max-w-[180px]">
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
                        <TableCell className="text-right font-semibold">{fmt(o.total)}</TableCell>
                        <TableCell>
                          <Badge variant={STATUS_VARIANT[o.status]}>{STATUS_LABEL[o.status]}</Badge>
                        </TableCell>
                      </TableRow>
                    ))
                }
              </TableBody>
            </Table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
