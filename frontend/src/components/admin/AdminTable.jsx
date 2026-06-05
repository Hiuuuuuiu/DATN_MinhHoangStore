import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableEmpty } from "@/components/ui/table";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

export function AdminTable({
  title,
  actions,
  filters,
  columns,
  data,
  renderRow,
  total,
  totalPages,
  page,
  onPageChange,
  loading,
  emptyMessage,
}) {
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {total > 0 && <p className="text-sm text-muted-foreground">{total} kết quả</p>}
        </div>
        {actions && (
          <div className="flex items-center gap-2 flex-wrap">{actions}</div>
        )}
      </div>

      {/* Filter Bar */}
      {filters && (
        <div className="flex flex-wrap items-center gap-2">{filters}</div>
      )}

      <div
        className="rounded-xl border border-border/50 bg-background overflow-hidden shadow-elevated"
      >
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map(col => (
                  <TableHead key={col.key} className={col.className}>{col.label}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.length === 0
                ? <TableEmpty colSpan={columns.length} message={emptyMessage} />
                : data.map((row, i) => renderRow(row, i))
              }
            </TableBody>
          </Table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Trang {page} / {totalPages}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
              <ChevronLeft className="size-4" /> Trước
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
              Sau <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
