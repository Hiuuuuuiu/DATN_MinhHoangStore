import { useState, useEffect } from "react";
import { Plus, Pencil, Trash2, Tag } from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router";
import { couponService } from "@/services/couponService";
import { getCouponStatus, formatCouponValue } from "@/lib/couponUtils";
import { useAdminData } from "@/hooks/useAdminData";
import { AdminTable } from "@/components/admin/AdminTable";
import { TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

const schema = z.object({
  code: z.string().min(3, "Tối thiểu 3 ký tự").toUpperCase(),
  description: z.string().optional(),
  type: z.enum(["percent", "fixed"]),
  value: z.coerce.number().min(1, "Phải > 0"),
  maxDiscount: z.coerce.number().optional(),
  minOrderValue: z.coerce.number().optional(),
  startDate: z.string().optional(),
  expiresAt: z.string().optional(),
  isActive: z.boolean().default(true),
});

function CouponForm({ defaultValues, onSubmit, loading }) {
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: defaultValues || { type: "percent", value: "", isActive: true },
  });
  const type = watch("type");

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Mã giảm giá *</Label>
          <Input placeholder="SUMMER20" {...register("code")} className="uppercase" />
          {errors.code && <p className="text-xs text-destructive">{errors.code.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label>Loại *</Label>
          <Select value={type} onValueChange={v => setValue("type", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="percent">Phần trăm (%)</SelectItem>
              <SelectItem value="fixed">Số tiền cố định (đ)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>{type === "percent" ? "Giảm (%) *" : "Giảm (đ) *"}</Label>
          <Input type="number" placeholder={type === "percent" ? "10" : "50000"} {...register("value")} />
          {errors.value && <p className="text-xs text-destructive">{errors.value.message}</p>}
        </div>
        {type === "percent" && (
          <div className="space-y-1.5">
            <Label>Giảm tối đa (đ)</Label>
            <Input type="number" placeholder="200000" {...register("maxDiscount")} />
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Đơn tối thiểu (đ)</Label>
          <Input type="number" placeholder="0" {...register("minOrderValue")} />
        </div>
        <div className="space-y-1.5">
          <Label>Trạng thái</Label>
          <Select value={watch("isActive") ? "true" : "false"} onValueChange={v => setValue("isActive", v === "true")}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="true">Hoạt động</SelectItem>
              <SelectItem value="false">Tắt</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Ngày bắt đầu</Label>
          <Input type="datetime-local" {...register("startDate")} />
        </div>
        <div className="space-y-1.5">
          <Label>Ngày hết hạn</Label>
          <Input type="datetime-local" {...register("expiresAt")} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Mô tả</Label>
        <Input placeholder="Giảm 20% nhân dịp hè" {...register("description")} />
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Đang lưu..." : "Lưu mã giảm giá"}
      </Button>
    </form>
  );
}

export default function CouponsPage() {
  const navigate = useNavigate();
  const { data, total, totalPages, loading, params, setPage, refetch } = useAdminData(couponService.getAll);
  const [dialog, setDialog] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleCreate = async (data) => {
    setSaving(true);
    try {
      await couponService.create(data);
      toast.success("Tạo mã thành công!");
      setDialog(null); refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi tạo mã");
    } finally { setSaving(false); }
  };

  const handleUpdate = async (data) => {
    setSaving(true);
    try {
      await couponService.update(dialog.coupon._id, data);
      toast.success("Cập nhật thành công!");
      setDialog(null); refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi cập nhật");
    } finally { setSaving(false); }
  };

  const handleDelete = async (coupon) => {
    if (!confirm(`Xoá mã "${coupon.code}"?`)) return;
    try {
      await couponService.delete(coupon._id);
      toast.success("Đã xoá!"); refetch();
    } catch (err) {
      toast.error("Lỗi xoá");
    }
  };



  const openEdit = (coupon) => {
    const appProd = Array.isArray(coupon.applicableProducts)
      ? coupon.applicableProducts.map(p => (typeof p === "string" ? p : p._id))
      : [];
    setDialog({ 
      mode: "edit", 
      coupon: { 
        ...coupon, 
        applicableProducts: appProd,
        startDate: coupon.startDate
          ? new Date(coupon.startDate).toISOString().slice(0, 16)
          : "",
        expiresAt: coupon.expiresAt
          ? new Date(coupon.expiresAt).toISOString().slice(0, 16)
          : "",
      } 
    });
  };

  return (
    <>
      <AdminTable
        title="Mã giảm giá"
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate("/admin/coupons/apply")}>
              <Tag className="size-4" /> Áp mã giảm giá
            </Button>
            <Button size="sm" onClick={() => setDialog({ mode: "create" })}>
              <Plus className="size-4" /> Tạo mã
            </Button>
          </div>
        }
        columns={[
          { key: "code", label: "Mã" },
          { key: "type", label: "Loại / Giá trị" },
          { key: "usage", label: "Đã dùng" },
          { key: "dates", label: "Thời gian" },
          { key: "status", label: "Trạng thái" },
          { key: "actions", label: "", className: "w-20" },
        ]}
        data={data}
        total={total}
        totalPages={totalPages}
        page={params.page}
        onPageChange={setPage}
        loading={loading}
        emptyMessage="Chưa có mã giảm giá"
        renderRow={(coupon) => (
          <TableRow key={coupon._id}>
            <TableCell>
              <p className="font-mono font-bold text-sm">{coupon.code}</p>
              {coupon.description && <p className="text-xs text-muted-foreground">{coupon.description}</p>}
            </TableCell>
            <TableCell>
              <Badge variant={coupon.type === "percent" ? "info" : "default"}>{formatCouponValue(coupon)}</Badge>
              {coupon.minOrderValue > 0 && (
                <p className="text-xs text-muted-foreground mt-0.5">Từ {coupon.minOrderValue.toLocaleString("vi-VN")}đ</p>
              )}
            </TableCell>
            <TableCell className="text-sm">
              {coupon.usedCount ?? 0}
            </TableCell>
            <TableCell className="text-xs text-muted-foreground space-y-0.5">
              {coupon.startDate && (
                <p>Từ: {new Date(coupon.startDate).toLocaleDateString("vi-VN")}</p>
              )}
              {coupon.expiresAt
                ? <p>Đến: {new Date(coupon.expiresAt).toLocaleDateString("vi-VN")}</p>
                : <p>Không hết hạn</p>
              }
            </TableCell>
            <TableCell>
              {(() => { const s = getCouponStatus(coupon); return <Badge variant={s.variant}>{s.label}</Badge>; })()}
            </TableCell>
            <TableCell>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon-sm" onClick={() => openEdit(coupon)}>
                  <Pencil className="size-3.5" />
                </Button>
                <Button variant="ghost" size="icon-sm" className="text-destructive hover:text-destructive" onClick={() => handleDelete(coupon)}>
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        )}
      />

      <Dialog open={!!dialog} onOpenChange={() => setDialog(null)}>
        <DialogContent className="max-w-xl" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{dialog?.mode === "create" ? "Tạo mã giảm giá" : "Sửa mã giảm giá"}</DialogTitle>
          </DialogHeader>
          <CouponForm
            defaultValues={dialog?.coupon}
            onSubmit={dialog?.mode === "create" ? handleCreate : handleUpdate}
            loading={saving}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}