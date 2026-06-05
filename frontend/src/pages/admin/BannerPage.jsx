import { useState } from "react";
import { Plus, Pencil, ToggleLeft, ToggleRight, ExternalLink, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { bannerService } from "@/services/bannerService";
import { useAdminData } from "@/hooks/useAdminData";
import { AdminTable } from "@/components/admin/AdminTable";
import { BannerForm } from "@/components/admin/BannerForm";
import { TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const POSITION_LABEL   = { hero: "Hero (trang chủ)", promo: "Khuyến mãi", sidebar: "Sidebar" };
const POSITION_VARIANT = { hero: "default", promo: "info", sidebar: "secondary" };

export default function BannerPage() {
  const { data, total, totalPages, loading, params, setPage, refetch } =
    useAdminData(bannerService.getAll);
  const [dialog, setDialog] = useState(null); // { mode: "create" | "edit", banner?, defaultValues? }
  const [saving, setSaving] = useState(false);

  const handleCreate = async (data) => {
    setSaving(true);
    try {
      await bannerService.create(data);
      toast.success("Tạo banner thành công!");
      setDialog(null);
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi tạo banner");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (data) => {
    setSaving(true);
    try {
      await bannerService.update(dialog.banner._id, data);
      toast.success("Cập nhật thành công!");
      setDialog(null);
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi cập nhật");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner) => {
    try {
      await bannerService.update(banner._id, { isActive: !banner.isActive });
      toast.success(banner.isActive ? "Đã ẩn banner" : "Đã hiện banner");
      refetch();
    } catch {
      toast.error("Lỗi cập nhật trạng thái");
    }
  };

  const openEdit = (banner) => {
    setDialog({
      mode: "edit",
      banner,
      defaultValues: {
        ...banner,
        startDate: banner.startDate ? new Date(banner.startDate).toISOString().slice(0, 16) : "",
        endDate:   banner.endDate   ? new Date(banner.endDate).toISOString().slice(0, 16)   : "",
      },
    });
  };

  return (
    <>
      <AdminTable
        title="Quản lý Banner"
        actions={
          <Button size="sm" onClick={() => setDialog({ mode: "create" })}>
            <Plus className="size-4" /> Thêm banner
          </Button>
        }
        filters={
          <p className="text-xs text-muted-foreground">
            {total} banner · Kéo để sắp xếp thứ tự qua trường <strong>Thứ tự</strong>.
          </p>
        }
        columns={[
          { key: "preview",  label: "Preview",     className: "w-40" },
          { key: "info",     label: "Thông tin" },
          { key: "position", label: "Vị trí" },
          { key: "dates",    label: "Thời gian" },
          { key: "status",   label: "Trạng thái",  className: "w-28" },
          { key: "actions",  label: "",             className: "w-24" },
        ]}
        data={data}
        total={total}
        totalPages={totalPages}
        page={params.page}
        onPageChange={setPage}
        loading={loading}
        emptyMessage="Chưa có banner nào. Hãy thêm banner đầu tiên!"
        renderRow={(banner) => (
          <TableRow key={banner._id}>
            <TableCell>
              <div className="w-36 h-16 rounded-lg overflow-hidden bg-muted border border-border">
                {banner.imageUrl ? (
                  <img src={banner.imageUrl} alt={banner.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <ImageIcon className="size-5 text-muted-foreground" />
                  </div>
                )}
              </div>
            </TableCell>

            <TableCell>
              <p className="text-sm font-medium">{banner.title}</p>
              {banner.subtitle && (
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{banner.subtitle}</p>
              )}
              {banner.linkUrl && (
                <a
                  href={banner.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary mt-0.5 hover:underline"
                >
                  <ExternalLink className="size-3" />
                  {banner.linkLabel || banner.linkUrl}
                </a>
              )}
            </TableCell>

            <TableCell>
              <Badge variant={POSITION_VARIANT[banner.position]}>
                {POSITION_LABEL[banner.position] || banner.position}
              </Badge>
              <p className="text-xs text-muted-foreground mt-0.5">Thứ tự: {banner.sortOrder}</p>
            </TableCell>

            <TableCell>
              {banner.startDate || banner.endDate ? (
                <div className="text-xs text-muted-foreground space-y-0.5">
                  {banner.startDate && <p>Từ: {new Date(banner.startDate).toLocaleDateString("vi-VN")}</p>}
                  {banner.endDate   && <p>Đến: {new Date(banner.endDate).toLocaleDateString("vi-VN")}</p>}
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">Không giới hạn</span>
              )}
            </TableCell>

            <TableCell>
              <button
                onClick={() => handleToggleActive(banner)}
                className="flex items-center gap-1.5 text-sm cursor-pointer"
                title={banner.isActive ? "Click để ẩn" : "Click để hiện"}
              >
                {banner.isActive
                  ? <ToggleRight className="size-5 text-primary" />
                  : <ToggleLeft  className="size-5 text-muted-foreground" />}
                <span className={banner.isActive ? "text-primary text-xs font-medium" : "text-muted-foreground text-xs"}>
                  {banner.isActive ? "Hiển thị" : "Đã ẩn"}
                </span>
              </button>
            </TableCell>

            <TableCell>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon-sm" onClick={() => openEdit(banner)}>
                  <Pencil className="size-3.5" />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        )}
      />

      <Dialog open={!!dialog} onOpenChange={() => setDialog(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>
              {dialog?.mode === "create" ? "Thêm banner mới" : "Chỉnh sửa banner"}
            </DialogTitle>
          </DialogHeader>
          {dialog && (
            <BannerForm
              key={dialog.banner?._id || "create"}
              defaultValues={dialog.defaultValues}
              onSubmit={dialog.mode === "create" ? handleCreate : handleUpdate}
              loading={saving}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}