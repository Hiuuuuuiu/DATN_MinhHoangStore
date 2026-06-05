import { useState, useEffect, useCallback } from "react";
import { TrendingUp, ShoppingCart, BarChart2, XCircle, Info, Zap, Star } from "lucide-react";
import { toast } from "sonner";
import { orderService } from "@/services/orderService";
import { Badge } from "@/components/ui/badge";

// Dashboard sub-components
import { FilterBar }          from "@/components/admin/dashboard/FilterBar";
import { StatCard }           from "@/components/admin/dashboard/StatCard";
import { ProductTable }       from "@/components/admin/dashboard/ProductTable";
import { ChartSection }       from "@/components/admin/dashboard/ChartSection";
import { ScoreInfoModal }     from "@/components/admin/dashboard/ScoreInfoModal";
import { ProductDetailModal } from "@/components/admin/dashboard/ProductDetailModal";
import { ChartDetailModal }   from "@/components/admin/dashboard/ChartDetailModal";
import { RevenueDetailPage }  from "@/components/admin/dashboard/RevenueDetailPage";
import {
  fmt, today, PERIODS, STATUS_LABEL, STATUS_VARIANT, STATUS_COLOR,
  periodToParams, downloadBlob,
} from "@/components/admin/dashboard/dashboardUtils";

export default function AdminDashboardPage() {
  const [period,     setPeriod]     = useState("today");
  const [customFrom, setCustomFrom] = useState(today());
  const [customTo,   setCustomTo]   = useState(today());

  const [stats,   setStats]   = useState(null);
  const [loading, setLoading] = useState(true);

  // Sub-page navigation: null = dashboard overview
  const [detailView, setDetailView] = useState(null);

  // Modals
  const [chartModal,   setChartModal]   = useState({ open: false, date: null });
  const [productModal, setProductModal] = useState({ open: false, product: null });
  const [scoreInfo,    setScoreInfo]    = useState(false);

  // Export loading states
  const [exportTop, setExportTop] = useState(false);
  const [exportBot, setExportBot] = useState(false);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const res = await orderService.getRevenue(periodToParams(period, customFrom, customTo));
      setStats(res);
    } catch {
      toast.error("Lỗi tải dữ liệu");
    } finally {
      setLoading(false);
    }
  }, [period, customFrom, customTo]);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  const handlePeriod = (p) => {
    setPeriod(p);
    if (p !== "custom") { setCustomFrom(today()); setCustomTo(today()); }
  };

  const handleExportProducts = async (type, setLoad) => {
    setLoad(true);
    try {
      const blob = await orderService.exportProducts({
        ...periodToParams(period, customFrom, customTo),
        type,
        limit: 50,
      });
      downloadBlob(blob, `san-pham-${type}-${period}-${today()}.xlsx`);
      toast.success("Xuất Excel thành công!");
    } catch {
      toast.error("Lỗi xuất file");
    } finally {
      setLoad(false);
    }
  };

  const handleBarClick = (data) => {
    if (!data?.activePayload?.[0]) return;
    const date = data.activePayload[0].payload.date;
    setChartModal({ open: true, date });
  };

  // ── Sub-page: Revenue Detail ───────────────────────────────────────────────
  if (detailView) {
    return (
      <RevenueDetailPage
        period={period}
        customFrom={customFrom}
        customTo={customTo}
        onBack={() => setDetailView(null)}
      />
    );
  }

  // ── Derived data ───────────────────────────────────────────────────────────
  const summary         = stats?.summary         || {};
  const byStatus        = stats?.byStatus        || [];
  const topProducts     = (stats?.topProducts     || []).slice(0, 10);
  const bottomProducts  = (stats?.bottomProducts  || []).slice(0, 10);
  const featuredProducts= (stats?.featuredProducts|| []).slice(0, 6);
  const todayStats      = stats?.todayStats      || {};
  const periodLabel     = PERIODS.find((p) => p.value === period)?.label ?? period;

  const statCards = [
    {
      label:   "Doanh thu",
      value:   fmt(summary.totalRevenue),
      sub:     period !== "today" ? `Hôm nay: ${fmt(todayStats.revenue)}` : undefined,
      icon:    TrendingUp,
      accent:  "bg-primary",
      onClick: () => setDetailView("revenue"),
    },
    {
      label:   "Số đơn hàng",
      value:   (summary.totalOrders ?? 0).toLocaleString("vi-VN"),
      sub:     period !== "today" ? `Hôm nay: ${todayStats.orders ?? 0} đơn` : undefined,
      icon:    ShoppingCart,
      accent:  "bg-blue-500",
      onClick: () => setDetailView("revenue"),
    },
    {
      label:  "Giá trị TB / đơn",
      value:  fmt(summary.avgOrderValue),
      icon:   BarChart2,
      accent: "bg-orange-500",
    },
    {
      label:  "Đơn đã huỷ",
      value:  (byStatus.find((s) => s._id === "cancelled")?.count ?? 0).toLocaleString("vi-VN"),
      sub:    "Trong kỳ",
      icon:   XCircle,
      accent: "bg-red-500",
    },
  ];

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-xl font-bold">Tổng quan</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Đang xem: <span className="text-foreground font-medium">{periodLabel}</span>
          </p>
        </div>
        <FilterBar
          period={period} onPeriod={handlePeriod}
          customFrom={customFrom} customTo={customTo}
          onFrom={setCustomFrom} onTo={setCustomTo}
        />
      </div>

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((c) => (
          <StatCard key={c.label} {...c} loading={loading} />
        ))}
      </div>

      {/* ── Top / Bottom Products ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ProductTable
          title="🔥 Sản phẩm bán chạy nhất"
          data={topProducts}
          loading={loading}
          onRowClick={(p) => setProductModal({ open: true, product: p })}
          onExport={() => handleExportProducts("top", setExportTop)}
          exporting={exportTop}
        />
        <ProductTable
          title="📉 Sản phẩm bán ít nhất"
          data={bottomProducts}
          loading={loading}
          onRowClick={(p) => setProductModal({ open: true, product: p })}
          onExport={() => handleExportProducts("bottom", setExportBot)}
          exporting={exportBot}
        />
      </div>

      {/* ── Featured Products (Score) ── */}
      {(loading || featuredProducts.length > 0) && (
        <div className="rounded-2xl border border-border/40 bg-background p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Zap className="size-4 text-yellow-500" />
              <p className="font-semibold text-sm">Sản phẩm nổi bật (Featured Score)</p>
            </div>
            <button
              onClick={() => setScoreInfo(true)}
              className="flex items-center gap-1 text-xs text-primary hover:underline cursor-pointer"
            >
              <Info className="size-3" /> Xem công thức
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {loading
              ? Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />
              ))
              : featuredProducts.map((p, i) => (
                <div
                  key={p._id}
                  onClick={() => setProductModal({ open: true, product: p })}
                  className="flex items-center gap-2.5 p-3 rounded-xl border border-border/40 hover:border-primary/40 cursor-pointer transition-colors group"
                >
                  <div className="relative shrink-0">
                    {p.thumbnail
                      ? <img src={p.thumbnail} alt="" className="h-10 w-10 rounded-lg object-cover" />
                      : <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center text-sm">📱</div>
                    }
                    {i < 3 && (
                      <span className="absolute -top-1.5 -right-1.5 text-[10px] leading-none">
                        {["🥇", "🥈", "🥉"][i]}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium line-clamp-1 group-hover:text-primary transition-colors">{p.name}</p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded-full">
                        {p.featuredScore?.toFixed(1)}
                      </span>
                      {p.avgRating > 0 && (
                        <div className="flex items-center gap-0.5">
                          <Star className="size-2.5 fill-yellow-400 text-yellow-400" />
                          <span className="text-[10px] text-muted-foreground">{p.avgRating?.toFixed(1)}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))
            }
          </div>
        </div>
      )}

      {/* ── Order Status Breakdown ── */}
      <div className="rounded-2xl border border-border/40 shadow-glow p-5">
        <p className="font-semibold text-sm mb-4">Phân bổ trạng thái đơn hàng</p>
        {loading
          ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-6 bg-muted animate-pulse rounded" />
              ))}
            </div>
          )
          : byStatus.length === 0
            ? <p className="text-sm text-muted-foreground">Chưa có dữ liệu</p>
            : (
              <div className="space-y-2.5">
                {byStatus.map((s) => {
                  const maxCount = Math.max(...byStatus.map((x) => x.count), 1);
                  const pct = Math.round((s.count / maxCount) * 100);
                  return (
                    <div key={s._id} className="flex items-center gap-3">
                      <Badge variant={STATUS_VARIANT[s._id]} className="w-32 justify-center shrink-0 text-xs">
                        {STATUS_LABEL[s._id] || s._id}
                      </Badge>
                      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: STATUS_COLOR[s._id] || "hsl(var(--primary))" }}
                        />
                      </div>
                      <span className="text-sm font-semibold tabular-nums w-10 text-right">{s.count}</span>
                    </div>
                  );
                })}
              </div>
            )
        }
      </div>

      {/* ── Chart ── */}
      <ChartSection onBarClick={handleBarClick} />

      {/* ── Modals ── */}
      <ChartDetailModal
        open={chartModal.open}
        date={chartModal.date}
        onClose={() => setChartModal({ open: false, date: null })}
      />
      <ProductDetailModal
        open={productModal.open}
        product={productModal.product}
        onClose={() => setProductModal({ open: false, product: null })}
      />
      <ScoreInfoModal open={scoreInfo} onClose={() => setScoreInfo(false)} />
    </div>
  );
}
