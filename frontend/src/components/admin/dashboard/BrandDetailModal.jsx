import { useState, useEffect } from "react";
import { TrendingUp, Package, ShoppingBag, Download, Search } from "lucide-react";
import { toast } from "sonner";
import { orderService } from "@/services/orderService";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { fmt, STATUS_LABEL, STATUS_VARIANT, downloadBlob } from "./dashboardUtils";

// ── Stat mini-card ────────────────────────────────────────────────────────────
function MiniStat({ icon: Icon, label, value, accent = "text-primary" }) {
  return (
    <div className="bg-muted/40 rounded-xl p-3 flex items-center gap-3">
      <div className="rounded-lg bg-primary/10 p-2">
        <Icon className={`size-4 ${accent}`} />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-bold text-sm">{value}</p>
      </div>
    </div>
  );
}

// ── Progress bar row ──────────────────────────────────────────────────────────
function ProductRow({ product, maxRevenue, color, index }) {
  const pct = maxRevenue > 0 ? Math.round((product.totalRevenue / maxRevenue) * 100) : 0;

  return (
    <div className="group p-3 rounded-xl hover:bg-muted/40 transition-colors">
      <div className="flex items-center gap-3 mb-2">
        {/* Rank badge */}
        <span
          className="shrink-0 size-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
          style={{ backgroundColor: color }}
        >
          {index + 1}
        </span>

        {/* Thumbnail */}
        {product.thumbnail
          ? <img src={product.thumbnail} alt="" className="h-9 w-9 rounded-lg object-cover border border-border shrink-0" />
          : <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center text-lg shrink-0">📱</div>
        }

        {/* Name + qty */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate leading-tight">{product.name}</p>
          <p className="text-xs text-muted-foreground">
            Đã bán: <span className="font-semibold text-foreground">{product.totalQty?.toLocaleString("vi-VN")}</span> sp
          </p>
        </div>

        {/* Revenue */}
        <p className="text-sm font-bold text-primary shrink-0">{fmt(product.totalRevenue)}</p>
      </div>

      {/* Progress bar */}
      <div className="ml-9 h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

// ── Main modal ────────────────────────────────────────────────────────────────
export function BrandDetailModal({ open, onClose, brand, color, periodParams }) {
  const [detail,     setDetail]     = useState(null);
  const [loading,    setLoading]    = useState(false);
  const [search,     setSearch]     = useState("");
  const [exporting,  setExporting]  = useState(false);

  useEffect(() => {
    if (!open || !brand) return;
    setLoading(true);
    setDetail(null);
    setSearch("");

    (async () => {
      try {
        // Lấy revenue detail lọc theo brand
        const res = await orderService.getRevenue({
          ...periodParams,
          brandId: brand._id,
        });
        setDetail(res);
      } catch {
        toast.error("Lỗi tải chi tiết thương hiệu");
      } finally {
        setLoading(false);
      }
    })();
  }, [open, brand, periodParams]);

  const handleExport = async () => {
    if (!brand) return;
    setExporting(true);
    try {
      const blob = await orderService.exportProducts({
        ...periodParams,
        brandId: brand._id,
        type: "top",
        limit: 100,
      });
      downloadBlob(blob, `doanh-thu-${brand.name}-${Date.now()}.xlsx`);
      toast.success("Xuất Excel thành công!");
    } catch {
      toast.error("Lỗi xuất file");
    } finally {
      setExporting(false);
    }
  };

  // Dùng topProducts từ response hoặc fallback về brand.products nếu có
  const allProducts = detail?.topProducts || brand?.products || [];
  const maxRevenue  = Math.max(...allProducts.map((p) => p.totalRevenue ?? 0), 1);

  const filtered = allProducts.filter((p) =>
    !search || p.name?.toLowerCase().includes(search.toLowerCase())
  );

  const totalRevenue = brand?.revenue ?? allProducts.reduce((s, p) => s + (p.totalRevenue ?? 0), 0);
  const totalQty     = brand?.qty     ?? allProducts.reduce((s, p) => s + (p.totalQty     ?? 0), 0);
  const pct          = brand?.pct     ?? 0;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-xl max-h-[88vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <div className="flex items-center gap-3">
            {/* Color dot */}
            <span
              className="size-3 rounded-full shrink-0"
              style={{ backgroundColor: color ?? "#6366f1" }}
            />
            <DialogTitle className="text-lg">{brand?.name}</DialogTitle>
            <Badge variant="outline" className="ml-auto text-xs">
              {pct}% thị phần
            </Badge>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-4 overflow-hidden flex-1">
          {/* Summary stats */}
          <div className="grid grid-cols-3 gap-3">
            <MiniStat
              icon={TrendingUp}
              label="Doanh thu"
              value={fmt(totalRevenue)}
              accent="text-primary"
            />
            <MiniStat
              icon={Package}
              label="Đã bán"
              value={`${totalQty?.toLocaleString("vi-VN")} sp`}
              accent="text-blue-500"
            />
            <MiniStat
              icon={ShoppingBag}
              label="Sản phẩm"
              value={`${allProducts.length} mã`}
              accent="text-violet-500"
            />
          </div>

          {/* Search + Export */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm sản phẩm..."
                className="pl-8 h-8 text-sm"
              />
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handleExport}
              disabled={exporting || loading}
              className="h-8 shrink-0"
            >
              <Download className="size-3.5" />
              Excel
            </Button>
          </div>

          {/* Product list */}
          <div className="overflow-y-auto flex-1 -mx-1 px-1">
            {loading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-16 bg-muted/50 animate-pulse rounded-xl" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                {search ? "Không tìm thấy sản phẩm" : "Chưa có dữ liệu"}
              </div>
            ) : (
              <div className="space-y-0.5">
                {filtered.map((product, i) => (
                  <ProductRow
                    key={product._id ?? i}
                    product={product}
                    maxRevenue={maxRevenue}
                    color={color ?? "#6366f1"}
                    index={i}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
