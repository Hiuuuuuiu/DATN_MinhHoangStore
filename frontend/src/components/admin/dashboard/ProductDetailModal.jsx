import { Star, Zap } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fmt } from "./dashboardUtils";

export function ProductDetailModal({ open, onClose, product }) {
  if (!product) return null;

  const scoreBreakdown   = product.scoreBreakdown;
  const variantBreakdown = product.variantBreakdown || [];

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Chi tiết sản phẩm</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* Product info */}
          <div className="flex items-center gap-3">
            {product.thumbnail
              ? <img src={product.thumbnail} alt="" className="h-16 w-16 rounded-xl object-cover border border-border" />
              : <div className="h-16 w-16 rounded-xl bg-muted flex items-center justify-center text-2xl">📱</div>
            }
            <div>
              <p className="font-semibold text-base leading-tight">{product.name}</p>
              {product.avgRating > 0 && (
                <div className="flex items-center gap-1 mt-1">
                  <Star className="size-3.5 fill-yellow-400 text-yellow-400" />
                  <span className="text-sm font-medium">{product.avgRating?.toFixed(1)}</span>
                  <span className="text-xs text-muted-foreground">({product.reviewCount ?? 0} đánh giá)</span>
                </div>
              )}
            </div>
          </div>

          {/* Stats grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-muted/40 rounded-xl p-3">
              <p className="text-xs text-muted-foreground mb-0.5">Đã bán</p>
              <p className="text-2xl font-bold">{product.totalQty}</p>
              <p className="text-xs text-muted-foreground">sản phẩm</p>
            </div>
            <div className="bg-muted/40 rounded-xl p-3">
              <p className="text-xs text-muted-foreground mb-0.5">Doanh thu</p>
              <p className="text-lg font-bold text-primary">{fmt(product.totalRevenue)}</p>
            </div>
          </div>

          {/* Variant breakdown */}
          {variantBreakdown.length > 0 && (
            <div className="border border-border/50 rounded-xl p-3">
              <p className="text-sm font-semibold mb-2">Doanh số theo phiên bản</p>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {variantBreakdown.map((v, i) => {
                  const pct   = product.totalQty > 0 ? Math.round((v.qty / product.totalQty) * 100) : 0;
                  const label = [v.color, v.storage].filter(Boolean).join(" · ") || "—";
                  return (
                    <div key={i}>
                      <div className="flex items-center justify-between text-xs mb-0.5">
                        <span className="text-muted-foreground truncate max-w-[55%]">{label}</span>
                        <span className="font-medium tabular-nums">{v.qty} sp · {fmt(v.revenue)}</span>
                      </div>
                      <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary/70 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Featured score breakdown */}
          {product.featuredScore !== undefined && (
            <div className="border border-border/50 rounded-xl p-3">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5">
                  <Zap className="size-3.5 text-yellow-500" />
                  <p className="text-sm font-semibold">Featured Score</p>
                </div>
                <span className="text-lg font-bold text-primary">{product.featuredScore?.toFixed(1)}/100</span>
              </div>
              <div className="w-full h-2 bg-muted rounded-full overflow-hidden mb-3">
                <div
                  className="h-full bg-primary rounded-full transition-all"
                  style={{ width: `${Math.min(product.featuredScore, 100)}%` }}
                />
              </div>
              {scoreBreakdown && (
                <div className="space-y-1.5">
                  {[
                    { label: "Số lượng bán", weight: "40%", val: scoreBreakdown.qty    },
                    { label: "Doanh thu",    weight: "30%", val: scoreBreakdown.rev    },
                    { label: "Rating",       weight: "20%", val: scoreBreakdown.rating },
                    { label: "Đánh giá",     weight: "10%", val: scoreBreakdown.review },
                  ].map((r) => (
                    <div key={r.label} className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">
                        {r.label} <span className="text-primary/60">({r.weight})</span>
                      </span>
                      <span className="font-medium tabular-nums">{r.val?.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </DialogContent>
    </Dialog>
  );
}
