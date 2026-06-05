import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ToggleLeft, ToggleRight, Eye } from "lucide-react";
import { ImageUploader, uploadImageFile, deleteCloudinaryImage } from "@/components/admin/ImageUploader";
import { BannerPreview } from "@/components/admin/BannerPreview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

const schema = z.object({
  title:      z.string().min(1, "Bắt buộc"),
  subtitle:   z.string().optional(),
  imageUrl:   z.string().min(1, "Cần chọn ảnh"),
  imageId:    z.string().optional(),
  linkUrl:    z.string().optional(),
  linkLabel:  z.string().optional(),
  position:   z.enum(["hero", "promo", "sidebar"]),
  isActive:   z.boolean().default(true),
  sortOrder:  z.coerce.number().default(0),
  startDate:  z.string().optional(),
  endDate:    z.string().optional(),
});

export function BannerForm({ defaultValues, onSubmit, loading }) {
  const {
    register, handleSubmit, setValue, watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: defaultValues || {
      title: "", subtitle: "", imageUrl: "", imageId: "",
      linkUrl: "", linkLabel: "", position: "hero",
      isActive: true, sortOrder: 0, startDate: "", endDate: "",
    },
  });

  const imageUrl = watch("imageUrl");
  const imageId  = watch("imageId");
  const isActive = watch("isActive");
  const position = watch("position");

  // File đang chờ upload (chưa save)
  const [pendingFile, setPendingFile] = useState(null);
  const [previewUrl, setPreviewUrl]   = useState(null);
  // Track ảnh cũ đã bị xóa (chưa có ảnh mới) để delete Cloudinary khi submit
  const [removedImageId, setRemovedImageId] = useState(null);

  // imageId gốc từ server (dùng để xóa Cloudinary khi đổi ảnh)
  const originalImageId = defaultValues?.imageId || "";

  // Cleanup object URL khi unmount
  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
  }, [previewUrl]);

  const handleFileSelect = (file) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(file);
    setPendingFile(file);
    setPreviewUrl(url);
    setValue("imageUrl", url, { shouldValidate: true });
    setValue("imageId", "");
  };

  const handleRemove = () => {
    if (previewUrl) { URL.revokeObjectURL(previewUrl); setPreviewUrl(null); }
    // Nếu đang remove ảnh đã lưu Cloudinary mà chưa có ảnh mới → track để xóa khi submit
    if (!pendingFile && imageId) setRemovedImageId(imageId);
    setPendingFile(null);
    setValue("imageUrl", "");
    setValue("imageId", "");
  };

  const handleSubmitWrapper = async (data) => {
    let finalUrl = data.imageUrl;
    let finalId  = data.imageId;

    // Upload ảnh mới nếu có file pending
    if (pendingFile) {
      const res = await uploadImageFile(pendingFile, "phone-shop/banners");
      finalUrl = res.url;
      finalId  = res.publicId;
      // Xóa ảnh cũ trên Cloudinary nếu đổi ảnh mới
      if (originalImageId && originalImageId !== finalId) {
        await deleteCloudinaryImage(originalImageId);
      }
    } else if (removedImageId) {
      // User xóa ảnh cũ mà không upload mới → xóa Cloudinary
      await deleteCloudinaryImage(removedImageId);
    }

    const payload = { ...data, imageUrl: finalUrl, imageId: finalId };
    onSubmit(payload);
  };

  // Display URL: previewUrl (local) hoặc imageUrl từ form (cloudinary)
  const displayUrl = previewUrl || (imageId ? imageUrl : "");

  const previewValues = {
    imageUrl: displayUrl,
    title:     watch("title"),
    subtitle:  watch("subtitle"),
    linkLabel: watch("linkLabel"),
    position,
  };

  return (
    <div className="flex gap-6">
      {/* Form fields */}
      <form id="banner-form" onSubmit={handleSubmit(handleSubmitWrapper)} className="flex-1 space-y-4 min-w-0">
        <div className="space-y-1.5">
          <Label>Tiêu đề *</Label>
          <Input placeholder="Flash Sale 50% toàn bộ điện thoại" {...register("title")} />
          {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label>Phụ đề</Label>
          <Input placeholder="Ưu đãi có hạn – Chỉ hôm nay!" {...register("subtitle")} />
        </div>

        <div className="space-y-1.5">
          <Label>Ảnh banner *</Label>
          <ImageUploader
            value={displayUrl}
            publicId={imageId}
            pendingFile={pendingFile}
            folder="phone-shop/banners"
            onFileSelect={handleFileSelect}
            onRemove={handleRemove}
          />
          {errors.imageUrl && <p className="text-xs text-destructive">{errors.imageUrl.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Vị trí hiển thị</Label>
            <Select value={position} onValueChange={(v) => setValue("position", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="hero">Hero (trang chủ)</SelectItem>
                <SelectItem value="promo">Khuyến mãi</SelectItem>
                <SelectItem value="sidebar">Sidebar</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Thứ tự hiển thị</Label>
            <Input type="number" placeholder="0" {...register("sortOrder")} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Link khi click</Label>
          <Input placeholder="https://... hoặc /products?..." {...register("linkUrl")} />
        </div>

        <div className="space-y-1.5">
          <Label>Text nút CTA</Label>
          <Input placeholder="Mua ngay, Xem thêm..." {...register("linkLabel")} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Ngày bắt đầu</Label>
            <Input type="datetime-local" {...register("startDate")} />
          </div>
          <div className="space-y-1.5">
            <Label>Ngày kết thúc</Label>
            <Input type="datetime-local" {...register("endDate")} />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setValue("isActive", !isActive)}
            className="flex items-center gap-2 text-sm cursor-pointer"
          >
            {isActive
              ? <ToggleRight className="size-6 text-primary" />
              : <ToggleLeft  className="size-6 text-muted-foreground" />}
            <span className={isActive ? "text-primary font-medium" : "text-muted-foreground"}>
              {isActive ? "Đang hiển thị" : "Đã ẩn"}
            </span>
          </button>
        </div>

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Đang lưu..." : "Lưu banner"}
        </Button>
      </form>

      {/* Live Preview */}
      <div className="w-80 shrink-0 space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Eye className="size-4" />
          Preview
        </div>
        <div className="rounded-xl border border-dashed border-border bg-muted/30 p-3 min-h-40 flex items-center">
          <div className="w-full">
            <BannerPreview values={previewValues} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Preview cập nhật theo thời gian thực khi bạn thay đổi form.
        </p>
      </div>
    </div>
  );
}
