import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function ScoreInfoModal({ open, onClose }) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Công thức Featured Score</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-3 font-mono text-xs leading-6">
            Score =<br />
            &nbsp;&nbsp;(QtyNorm  × 0.40) +<br />
            &nbsp;&nbsp;(RevNorm  × 0.30) +<br />
            &nbsp;&nbsp;(Rating×20 × 0.20) +<br />
            &nbsp;&nbsp;(ReviewNorm × 0.10)
          </div>
          <div className="space-y-2">
            {[
              { w: "40%", k: "QtyNorm",    d: "Số lượng bán / Max bán × 100" },
              { w: "30%", k: "RevNorm",    d: "Doanh thu / Max doanh thu × 100" },
              { w: "20%", k: "Rating×20",  d: "Rating 0–5 scale lên 0–100" },
              { w: "10%", k: "ReviewNorm", d: "Số đánh giá / Max đánh giá × 100" },
            ].map((r) => (
              <div key={r.k} className="flex items-start gap-2">
                <span className="shrink-0 text-[10px] bg-primary text-primary-foreground px-1.5 py-0.5 rounded font-bold mt-0.5">
                  {r.w}
                </span>
                <div className="text-xs">
                  <span className="font-semibold">{r.k}</span>:{" "}
                  <span className="text-muted-foreground">{r.d}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground border-t border-border/40 pt-2">
            Kết quả: 0–100. Sản phẩm có score cao nhất sẽ được ưu tiên hiển thị ở vị trí nổi bật.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
