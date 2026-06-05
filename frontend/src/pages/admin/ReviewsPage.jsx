import { CheckCircle, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { reviewService } from "@/services/reviewService";
import { useAdminData } from "@/hooks/useAdminData";
import { AdminTable } from "@/components/admin/AdminTable";
import { TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

const statusVariant = { pending: "warning", approved: "success", hidden: "secondary" };
const statusLabel = { pending: "Chờ duyệt", approved: "Đã duyệt", hidden: "Đã ẩn" };

const Stars = ({ rating }) => (
  <span className="text-yellow-400 text-sm">{"★".repeat(rating)}{"☆".repeat(5 - rating)}</span>
);

export default function ReviewsPage() {
  const { data, total, totalPages, loading, params, updateParams, setPage, refetch } = useAdminData(
    reviewService.getAll, { status: "" }
  );

  const handleStatus = async (id, status) => {
    try {
      await reviewService.updateStatus(id, { status });
      toast.success("Cập nhật thành công!");
      refetch();
    } catch (err) {
      toast.error("Lỗi cập nhật");
    }
  };

  return (
    <AdminTable
      title="Bình luận & Đánh giá"
      actions={
        <Select
          value={params.status || "all"}
          onValueChange={v => updateParams({ status: v === "all" ? "" : v })}
        >
          <SelectTrigger className="h-8 w-36"><SelectValue placeholder="Tất cả" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả</SelectItem>
            <SelectItem value="pending">Chờ duyệt</SelectItem>
            <SelectItem value="approved">Đã duyệt</SelectItem>
            <SelectItem value="hidden">Đã ẩn</SelectItem>
          </SelectContent>
        </Select>
      }
      columns={[
        { key: "user", label: "Người dùng" },
        { key: "product", label: "Sản phẩm" },
        { key: "rating", label: "Đánh giá" },
        { key: "content", label: "Nội dung" },
        { key: "status", label: "Trạng thái" },
        { key: "date", label: "Ngày" },
        { key: "actions", label: "", className: "w-28" },
      ]}
      data={data}
      total={total}
      totalPages={totalPages}
      page={params.page}
      onPageChange={setPage}
      loading={loading}
      emptyMessage="Không có bình luận nào"
      renderRow={(review) => (
        <TableRow key={review._id}>
          <TableCell>
            <p className="text-sm font-medium">{review.user?.displayName}</p>
            <p className="text-xs text-muted-foreground">@{review.user?.username}</p>
          </TableCell>
          <TableCell>
            <p className="text-sm max-w-32 truncate">{review.product?.name}</p>
          </TableCell>
          <TableCell><Stars rating={review.rating} /></TableCell>
          <TableCell>
            <p className="text-sm max-w-48 line-clamp-2 text-muted-foreground">
              {review.content || "—"}
            </p>
          </TableCell>
          <TableCell>
            <Badge variant={statusVariant[review.status]}>{statusLabel[review.status]}</Badge>
          </TableCell>
          <TableCell className="text-xs text-muted-foreground">
            {new Date(review.createdAt).toLocaleDateString("vi-VN")}
          </TableCell>
          <TableCell>
            <div className="flex gap-1">
              {review.status !== "approved" && (
                <Button variant="ghost" size="icon-sm" className="text-green-600 hover:text-green-600" onClick={() => handleStatus(review._id, "approved")}>
                  <CheckCircle className="size-3.5" />
                </Button>
              )}
              {review.status !== "hidden" && (
                <Button variant="ghost" size="icon-sm" className="text-yellow-600 hover:text-yellow-600" onClick={() => handleStatus(review._id, "hidden")}>
                  <EyeOff className="size-3.5" />
                </Button>
              )}
            </div>
          </TableCell>
        </TableRow>
      )}
    />
  );
}