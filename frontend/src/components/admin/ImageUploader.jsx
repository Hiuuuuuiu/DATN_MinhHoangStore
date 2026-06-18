import { useState, useRef } from "react";
import { Upload, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/axios";


export function ImageUploader({
  value,
  publicId,
  pendingFile,
  onFileSelect,
  onRemove,
  folder = "phone-shop",
  className = "",
  aspectRatio = "square",
}) {
  const inputRef = useRef(null);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Chỉ chấp nhận file ảnh"); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("Ảnh không được vượt quá 5MB"); return; }
    onFileSelect(file);
    e.target.value = "";
  };

  const handleRemove = () => {
    onRemove();
  };

  const aspectClass = aspectRatio === "wide" ? "aspect-video" : "aspect-square";
  const displayUrl = value; // objectURL hoặc cloudinary URL

  return (
    <div className={`relative ${className}`}>
      {displayUrl ? (
        <div className={`relative ${aspectClass} rounded-lg overflow-hidden border bg-muted`}>
          <img src={displayUrl} alt="" className="w-full h-full object-cover" />
          {/* Badge chờ upload */}
          {pendingFile && (
            <span className="absolute bottom-1 left-1 right-1 text-center rounded bg-amber-500/80 text-[9px] font-semibold text-white py-0.5">
              ⏳ Chưa lưu
            </span>
          )}
          <button
            type="button"
            onClick={handleRemove}
            className="absolute top-1 right-1 bg-black/60 hover:bg-black/80 text-white rounded-full p-0.5 transition-colors cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`w-full ${aspectClass} rounded-lg border-2 border-dashed border-muted-foreground/30 hover:border-primary/50 flex flex-col items-center justify-center gap-1.5 transition-colors bg-muted/20 hover:bg-muted/40 cursor-pointer`}
        >
          <Upload className="size-5 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">Chọn ảnh</span>
        </button>
      )}
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
    </div>
  );
}

/**
 * uploadImageFile – helper dùng trong các form khi submit.
 * Upload một File lên Cloudinary, trả về { url, publicId }.
 */
export async function uploadImageFile(file, folder = "phone-shop") {
  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const res = await api.post("/upload", { data: base64, folder });
  return res.data; // { url, publicId }
}

/**
 * deleteCloudinaryImage – xóa ảnh khỏi Cloudinary (an toàn, không throw).
 */
export async function deleteCloudinaryImage(publicId) {
  if (!publicId) return;
  try {
    await api.delete("/upload", { data: { publicId } });
  } catch (err) {
    console.warn("Lỗi khi xoá ảnh Cloudinary:", err);
  }
}
