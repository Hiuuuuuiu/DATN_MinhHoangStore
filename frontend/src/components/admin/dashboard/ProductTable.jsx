import { Star, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { fmt } from "./dashboardUtils";

export function ProductTable({ title, data, loading, onRowClick, onExport, exporting, showScore }) {
  const colSpan = showScore ? 5 : 4;

  return (
    <div className="rounded-2xl border border-border/50 shadow-glow overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/40">
        <p className="font-semibold text-sm">{title}</p>
        <Button size="sm" variant="outline" onClick={onExport} disabled={exporting}>
          <Download className="size-3.5 mr-1" />
          {exporting ? "Đang xuất..." : "Excel"}
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">#</TableHead>
            <TableHead>Sản phẩm</TableHead>
            <TableHead className="text-right">Đã bán</TableHead>
            {showScore && <TableHead className="text-right">Score</TableHead>}
            <TableHead className="text-right">Doanh thu</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading
            ? Array.from({ length: 5 }).map((_, i) => (
              <TableRow key={i}>
                {Array.from({ length: colSpan }).map((_, j) => (
                  <TableCell key={j}><div className="h-4 bg-muted animate-pulse rounded" /></TableCell>
                ))}
              </TableRow>
            ))
            : !data?.length
              ? (
                <TableRow>
                  <TableCell colSpan={colSpan} className="text-center py-8 text-muted-foreground">
                    Chưa có dữ liệu
                  </TableCell>
                </TableRow>
              )
              : data.map((p, i) => (
                <TableRow
                  key={p._id ?? i}
                  className="cursor-pointer hover:bg-muted/40 transition-colors"
                  onClick={() => onRowClick(p)}
                >
                  <TableCell className="text-muted-foreground font-bold text-xs">{i + 1}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      {p.thumbnail
                        ? <img src={p.thumbnail} alt="" className="h-9 w-9 rounded-lg object-cover border border-border shrink-0" />
                        : <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center shrink-0">📱</div>
                      }
                      <div className="min-w-0">
                        <p className="text-sm font-medium line-clamp-1">{p.name}</p>
                        {p.avgRating > 0 && (
                          <div className="flex items-center gap-0.5 mt-0.5">
                            <Star className="size-2.5 fill-yellow-400 text-yellow-400" />
                            <span className="text-[10px] text-muted-foreground">{p.avgRating?.toFixed(1)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-semibold">{p.totalQty}</TableCell>
                  {showScore && (
                    <TableCell className="text-right">
                      <span className="inline-block text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                        {p.featuredScore?.toFixed(1) ?? "—"}
                      </span>
                    </TableCell>
                  )}
                  <TableCell className="text-right text-sm text-muted-foreground">{fmt(p.totalRevenue)}</TableCell>
                </TableRow>
              ))
          }
        </TableBody>
      </Table>
    </div>
  );
}
