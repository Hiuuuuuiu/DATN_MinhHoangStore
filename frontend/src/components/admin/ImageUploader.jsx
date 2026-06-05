import { useState, useRef } from "react";
import { Upload, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/axios";

/**
 * ImageUploader – lazy upload version.
 *
 * Khi user chọn file:
 *   - Chỉ preview local (URL.createObjectURL), CHƯA upload lên Cloudinary.
 *   - Gọi onFileSelect(file) để component cha giữ file.
 *
 * Khi user nhấn X (remove):
 *   - Nếu có publicId (ảnh đã lưu trên Cloudinary từ lần save trước) → KHÔNG xóa ngay,
 *     chỉ gọi onRemove() để component cha tự xử lý (xóa khi save hoặc hủy).
 *   - Nếu chỉ là preview local → revoke objectURL, gọi onRemove().
 *
 * Upload thực sự xảy ra khi form submit (component cha gọi uploadPending()).
 *
 * Props:
 *   value        – URL ảnh hiện tại (cloudinary URL hoặc objectURL preview)
 *   publicId     – publicId Cloudinary của ảnh đã lưu (nếu có)
 *   pendingFile  – File object đang chờ upload (do component cha giữ)
 *   onFileSelect – (file: File) => void  – khi chọn file mới
 *   onRemove     – () => void            – khi nhấn X
 *   folder       – folder Cloudinary
 *   aspectRatio  – "square" | "wide"
 *   className
 */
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
