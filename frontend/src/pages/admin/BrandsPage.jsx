import { useState, useEffect } from "react";
import { Pencil, Plus, ToggleLeft, ToggleRight } from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { brandService } from "@/services/brandService";
import { useAdminData } from "@/hooks/useAdminData";
import { AdminTable } from "@/components/admin/AdminTable";
import { ImageUploader, uploadImageFile, deleteCloudinaryImage } from "@/components/admin/ImageUploader";
import { TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuthStore } from "@/stores/useAuthStore";

// ─── Schema ────────────────────────────────────────────────────────────────────
const schema = z.object({
  name:         z.string().min(1, "Bắt buộc"),
  logoUrl:      z.string().optional(),
  logoId:       z.string().optional(),
  thumbnailUrl: z.string().optional(),
  thumbnailId:  z.string().optional(),
  description:  z.string().optional(),
  country:      z.string().optional(),
  sortOrder:    z.coerce.number().optional(),
});

// ─── Brand Form ────────────────────────────────────────────────────────────────
function BrandForm({ defaultValues, onSubmit, loading }) {
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: defaultValues || {
      name: "", logoUrl: "", logoId: "",
      thumbnailUrl: "", thumbnailId: "",
      description: "", country: "", sortOrder: 0,
    },
  });

  const logoUrl      = watch("logoUrl");
  const logoId       = watch("logoId");
  const thumbnailUrl = watch("thumbnailUrl");
  const thumbnailId  = watch("thumbnailId");

  // Pending files (chưa upload)
  const [pendingLogo,      setPendingLogo]      = useState(null);
  const [logoPreview,      setLogoPreview]      = useState(null);
  const [pendingThumb,     setPendingThumb]     = useState(null);
  const [thumbPreview,     setThumbPreview]     = useState(null);

  // Track ảnh cũ đã bị xóa (để delete Cloudinary khi submit)
  const [removedLogoId,  setRemovedLogoId]  = useState(null);
  const [removedThumbId, setRemovedThumbId] = useState(null);

  const originalLogoId      = defaultValues?.logoId      || "";
  const originalThumbnailId = defaultValues?.thumbnailId || "";

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      if (logoPreview)  URL.revokeObjectURL(logoPreview);
      if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    };
  }, [logoPreview, thumbPreview]);

  const handleLogoSelect = (file) => {
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    const url = URL.createObjectURL(file);
    setPendingLogo(file);
    setLogoPreview(url);
    setValue("logoUrl", url);
    setValue("logoId", "");
  };

  const handleLogoRemove = () => {
    if (logoPreview) { URL.revokeObjectURL(logoPreview); setLogoPreview(null); }
    // Nếu đang remove ảnh đã save trên Cloudinary, track để xóa khi submit
    if (!pendingLogo && logoId) setRemovedLogoId(logoId);
    setPendingLogo(null);
    setValue("logoUrl", "");
    setValue("logoId", "");
  };

  const handleThumbSelect = (file) => {
    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    const url = URL.createObjectURL(file);
    setPendingThumb(file);
    setThumbPreview(url);
    setValue("thumbnailUrl", url);
    setValue("thumbnailId", "");
  };

  const handleThumbRemove = () => {
    if (thumbPreview) { URL.revokeObjectURL(thumbPreview); setThumbPreview(null); }
    // Nếu đang remove ảnh đã save trên Cloudinary, track để xóa khi submit
    if (!pendingThumb && thumbnailId) setRemovedThumbId(thumbnailId);
    setPendingThumb(null);
    setValue("thumbnailUrl", "");
    setValue("thumbnailId", "");
  };

  const handleSubmitWrapper = async (data) => {
    let finalLogoUrl = data.logoUrl;
    let finalLogoId  = data.logoId;
    let finalThumbUrl = data.thumbnailUrl;
    let finalThumbId  = data.thumbnailId;

    // Upload logo nếu có file pending
    if (pendingLogo) {
      const res = await uploadImageFile(pendingLogo, "phone-shop/brands");
      finalLogoUrl = res.url;
      finalLogoId  = res.publicId;
      // Xóa ảnh gốc nếu đã đổi ảnh mới
      if (originalLogoId && originalLogoId !== finalLogoId) {
        await deleteCloudinaryImage(originalLogoId);
      }
    } else if (removedLogoId) {
      // User đã xóa ảnh mà không upload mới → xóa Cloudinary
      await deleteCloudinaryImage(removedLogoId);
    }

    // Upload thumbnail nếu có file pending
    if (pendingThumb) {
      const res = await uploadImageFile(pendingThumb, "phone-shop/brands/thumbnails");
      finalThumbUrl = res.url;
      finalThumbId  = res.publicId;
      // Xóa ảnh gốc nếu đã đổi ảnh mới
      if (originalThumbnailId && originalThumbnailId !== finalThumbId) {
        await deleteCloudinaryImage(originalThumbnailId);
      }
    } else if (removedThumbId) {
      // User đã xóa ảnh mà không upload mới → xóa Cloudinary
      await deleteCloudinaryImage(removedThumbId);
    }

    onSubmit({
      ...data,
      logoUrl:      finalLogoUrl,
      logoId:       finalLogoId,
      thumbnailUrl: finalThumbUrl,
      thumbnailId:  finalThumbId,
    });
  };

  const displayLogoUrl  = logoPreview  || (logoId      ? logoUrl      : "");
  const displayThumbUrl = thumbPreview || (thumbnailId ? thumbnailUrl : "");

  return (
    <form onSubmit={handleSubmit(handleSubmitWrapper)} className="space-y-4">
      {/* Tên */}
      <div className="space-y-1.5">
        <Label>Tên thương hiệu *</Label>
        <Input placeholder="Samsung" {...register("name")} />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      {/* Logo + Thumbnail cạnh nhau */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Logo thương hiệu</Label>
          <ImageUploader
            value={displayLogoUrl}
            publicId={logoId}
            pendingFile={pendingLogo}
            folder="phone-shop/brands"
            aspectRatio="square"
            onFileSelect={handleLogoSelect}
            onRemove={handleLogoRemove}
          />
          <p className="text-[11px] text-muted-foreground">PNG nền trong suốt, tỉ lệ 1:1</p>
        </div>

        <div className="space-y-1.5">
          <Label>Ảnh banner trang brand</Label>
          <ImageUploader
            value={displayThumbUrl}
            publicId={thumbnailId}
            pendingFile={pendingThumb}
            folder="phone-shop/brands/thumbnails"
            aspectRatio="wide"
            onFileSelect={handleThumbSelect}
            onRemove={handleThumbRemove}
          />
          <p className="text-[11px] text-muted-foreground">Ảnh header trang /products?brand=..., tỉ lệ 16:9</p>
        </div>
      </div>

      {/* Quốc gia + Thứ tự */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Quốc gia</Label>
          <Input placeholder="Hàn Quốc" {...register("country")} />
        </div>
        <div className="space-y-1.5">
          <Label>Thứ tự hiển thị</Label>
          <Input type="number" placeholder="0" {...register("sortOrder")} />
        </div>
      </div>

      {/* Mô tả */}
      <div className="space-y-1.5">
        <Label>Mô tả</Label>
        <textarea
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm resize-none h-20"
          placeholder="Mô tả ngắn về thương hiệu..."
          {...register("description")}
        />
      </div>

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Đang lưu..." : "Lưu thương hiệu"}
      </Button>
    </form>
  );
}

// ─── Brands Page ───────────────────────────────────────────────────────────────
export default function BrandsPage() {
  const { data, total, totalPages, loading, params, setPage, refetch } = useAdminData(
    (p) => brandService.getAll({ ...p, includeInactive: "true" })
  );
  const { user: currentUser } = useAuthStore();
  const isAdmin = currentUser?.role === "admin";
  const [dialog,   setDialog]   = useState(null);
  const [saving,   setSaving]   = useState(false);
  const [toggling, setToggling] = useState(null);

  const handleCreate = async (data) => {
    setSaving(true);
    try {
      await brandService.create(data);
      toast.success("Tạo thương hiệu thành công!");
      setDialog(null); refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi tạo thương hiệu");
    } finally { setSaving(false); }
  };

  const handleUpdate = async (data) => {
    setSaving(true);
    try {
      await brandService.update(dialog.brand._id, data);
      toast.success("Cập nhật thành công!");
      setDialog(null); refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi cập nhật");
    } finally { setSaving(false); }
  };

  const handleToggleStatus = async (brand) => {
    setToggling(brand._id);
    try {
      await brandService.toggleStatus(brand._id, !brand.isActive);
      toast.success(
        brand.isActive
          ? `Đã ngừng hoạt động "${brand.name}"`
          : `Đã kích hoạt "${brand.name}"`
      );
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi thay đổi trạng thái");
    } finally { setToggling(null); }
  };

  return (
    <>
      <AdminTable
        title="Thương hiệu"
        actions={
          <Button size="sm" onClick={() => setDialog({ mode: "create" })} disabled={!isAdmin}>
            <Plus className="size-4" /> Thêm thương hiệu
          </Button>
        }
        columns={[
          { key: "logo",      label: "Logo" },
          { key: "thumbnail", label: "Banner" },
          { key: "name",      label: "Tên" },
          { key: "country",   label: "Quốc gia" },
          { key: "order",     label: "Thứ tự" },
          { key: "status",    label: "Trạng thái" },
          { key: "actions",   label: "", className: "w-28" },
        ]}
        data={data}
        total={total}
        totalPages={totalPages}
        page={params.page}
        onPageChange={setPage}
        loading={loading}
        emptyMessage="Chưa có thương hiệu nào"
        renderRow={(brand) => (
          <TableRow key={brand._id} className={!brand.isActive ? "opacity-60" : ""}>
            {/* Logo */}
            <TableCell>
              {brand.logoUrl
                ? <img src={brand.logoUrl} alt={brand.name} className="h-8 w-auto object-contain" />
                : <div className="h-8 w-8 rounded bg-muted flex items-center justify-center text-xs font-medium">{brand.name[0]}</div>
              }
            </TableCell>

            {/* Thumbnail banner */}
            <TableCell>
              {brand.thumbnailUrl
                ? (
                  <img
                    src={brand.thumbnailUrl}
                    alt={`${brand.name} banner`}
                    className="h-8 w-16 object-cover rounded"
                  />
                )
                : <span className="text-xs text-muted-foreground">—</span>
              }
            </TableCell>

            {/* Tên + mô tả */}
            <TableCell>
              <p className="font-medium">{brand.name}</p>
              {brand.description && (
                <p className="text-xs text-muted-foreground truncate max-w-48">{brand.description}</p>
              )}
            </TableCell>

            <TableCell className="text-sm">{brand.country || "—"}</TableCell>
            <TableCell className="text-sm text-muted-foreground">{brand.sortOrder ?? 0}</TableCell>

            <TableCell>
              <Badge variant={brand.isActive ? "success" : "secondary"}>
                {brand.isActive ? "Hoạt động" : "Ngừng hoạt động"}
              </Badge>
            </TableCell>

            <TableCell>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon-sm" title="Chỉnh sửa"
                  onClick={() => setDialog({ mode: "edit", brand })}
                  disabled={!isAdmin}>
                  <Pencil className="size-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  title={brand.isActive ? "Ngừng hoạt động" : "Kích hoạt"}
                  disabled={toggling === brand._id}
                  onClick={() => handleToggleStatus(brand)}
                  className={brand.isActive ? "text-amber-500 hover:text-amber-600" : "text-green-500 hover:text-green-600"}
                >
                  {brand.isActive
                    ? <ToggleRight className="size-4" />
                    : <ToggleLeft  className="size-4" />
                  }
                </Button>
              </div>
            </TableCell>
          </TableRow>
        )}
      />

      <Dialog open={!!dialog} onOpenChange={() => setDialog(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {dialog?.mode === "create" ? "Thêm thương hiệu" : `Sửa: ${dialog?.brand?.name}`}
            </DialogTitle>
          </DialogHeader>
          <BrandForm
            key={dialog?.brand?._id || "create"}
            defaultValues={dialog?.brand}
            onSubmit={dialog?.mode === "create" ? handleCreate : handleUpdate}
            loading={saving}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}