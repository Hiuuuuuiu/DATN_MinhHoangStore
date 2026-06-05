import { useState, useRef } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, Upload, Loader2, Plus, GripVertical } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

// ─── Zod ─────────────────────────────────────────────────────────────────────

const variantSchema = z.object({
  color:        z.string().min(1, "Bắt buộc"),
  storage:      z.string().min(1, "Bắt buộc"),
  price:        z.coerce.number().min(1000, "Giá phải > 0"),
  comparePrice: z.coerce.number().optional(),
  stock:        z.coerce.number().min(0, "Không âm"),
  sku:          z.string().optional(),
  _localImages: z.array(z.any()).optional(),
  images:       z.array(z.string()).optional(),
  imageIds:     z.array(z.string()).optional(),
});

const productSchema = z
  .object({
    name:           z.string().min(2, "Tối thiểu 2 ký tự"),
    brand:          z.string().min(1, "Chọn thương hiệu"),
    originType:     z.enum(["chinh_hang_vna", "nhap_khau"]),
    regionCode:     z.string().optional(),
    status:         z.enum(["draft", "published", "discontinued"]),
    _thumbnailFile: z.any().optional(),
    thumbnail:      z.string().optional(),
    thumbnailId:    z.string().optional(),
    tags:           z.string().optional(),
    specs: z.object({
      screen: z.string().optional(), chipset: z.string().optional(),
      ram: z.string().optional(), battery: z.string().optional(),
      charging: z.string().optional(), camera: z.string().optional(),
      frontCamera: z.string().optional(), os: z.string().optional(),
      sim: z.string().optional(), connectivity: z.string().optional(),
      dimensions: z.string().optional(), weight: z.coerce.number().optional(),
      waterResistance: z.string().optional(),
    }),
    variants: z.array(variantSchema).min(1, "Phải có ít nhất 1 biến thể"),
  })
  .superRefine((data, ctx) => {
    if (data.originType === "nhap_khau" && !data.regionCode) {
      ctx.addIssue({
        path: ["regionCode"],
        code: z.ZodIssueCode.custom,
        message: "Vui lòng chọn Region Code cho hàng nhập khẩu",
      });
    }
  });

export { productSchema };

// ─── Micro UI ─────────────────────────────────────────────────────────────────

const FE = ({ msg }) =>
  msg ? <p className="text-xs text-destructive mt-0.5">{msg}</p> : null;

const F = ({ label, error, children }) => (
  <div className="space-y-1.5">
    {label && <Label className="text-xs">{label}</Label>}
    {children}
    <FE msg={error} />
  </div>
);

const SectionLabel = ({ children }) => (
  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground pb-1 border-b border-border">{children}</p>
);

const grid2 = "grid grid-cols-2 gap-3";
const grid3 = "grid grid-cols-3 gap-3";

// ─── Upload helper ────────────────────────────────────────────────────────────

const toBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

async function uploadFile(file, folder = "phone-shop") {
  const base64 = await toBase64(file);
  const res = await api.post("/upload", { data: base64, folder });
  return res.data; // { url, publicId }
}

// ─── LocalImagePicker (single) ───────────────────────────────────────────────

function LocalImagePicker({ value, previewUrl, onFileSelect, onRemove, aspectClass = "aspect-square", className = "" }) {
  const inputRef = useRef(null);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Chỉ chấp nhận file ảnh"); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("Ảnh không được vượt quá 5MB"); return; }
    onFileSelect(file);
    e.target.value = "";
  };

  const displayUrl = previewUrl || value;

  return (
    <div className={`relative ${className}`}>
      {displayUrl ? (
        <div className={`relative ${aspectClass} overflow-hidden rounded-lg border bg-muted`}>
          <img src={displayUrl} alt="" className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={onRemove}
            className="absolute top-1 right-1 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80 transition-colors cursor-pointer"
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

// ─── GalleryPicker — nhiều ảnh sản phẩm, chỉ upload khi lưu ────────────────

function GalleryPicker({ uploadedImages = [], uploadedImageIds = [], localFiles = [], onAddFiles, onRemoveUploaded, onRemoveLocal }) {
  const inputRef = useRef(null);

  const handleFiles = (e) => {
    const files = Array.from(e.target.files || []);
    const valid = files.filter((f) => f.type.startsWith("image/") && f.size <= 5 * 1024 * 1024);
    if (valid.length !== files.length) toast.error("Một số ảnh bị bỏ qua (chỉ nhận ảnh ≤ 5MB)");
    if (!valid.length) return;
    onAddFiles(valid.map((f) => ({ file: f, preview: URL.createObjectURL(f) })));
    e.target.value = "";
  };

  const total = uploadedImages.length + localFiles.length;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {uploadedImages.map((url, idx) => (
          <div key={`up-${idx}`} className="relative h-20 w-20 rounded-lg overflow-hidden border border-border bg-muted flex-shrink-0">
            <img src={url} alt="" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => onRemoveUploaded(idx)}
              className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80 cursor-pointer"
            >
              <X className="size-3" />
            </button>
          </div>
        ))}
        {localFiles.map((item, idx) => (
          <div key={`local-${idx}`} className="relative h-20 w-20 rounded-lg overflow-hidden border-2 border-dashed border-amber-400 bg-muted flex-shrink-0">
            <img src={item.preview} alt="" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => onRemoveLocal(idx)}
              className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80 cursor-pointer"
            >
              <X className="size-3" />
            </button>
            <span className="absolute bottom-0 left-0 right-0 bg-amber-500/80 text-center text-[8px] text-white py-0.5">chờ lưu</span>
          </div>
        ))}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="h-20 w-20 rounded-lg border-2 border-dashed border-muted-foreground/30 bg-muted/20 hover:border-primary/50 hover:bg-muted/40 transition-colors flex flex-col items-center justify-center gap-1 flex-shrink-0 cursor-pointer"
        >
          <Plus className="size-5 text-muted-foreground" />
          <span className="text-[10px] text-muted-foreground">Thêm ảnh</span>
        </button>
      </div>
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFiles} />
    </div>
  );
}

// ─── Block Editor — mỗi block = H2 + Hình ảnh ────────────────────────────────
// block shape: { heading, imageFile (File|null), imagePreview (objectURL|null), imageUrl (Cloudinary), imageId, alt, caption }

function BlockEditor({ blocks, onChange }) {
  const fileInputRefs = useRef({});

  const addBlock = () =>
    onChange([...blocks, { heading: "", imageFile: null, imagePreview: null, imageUrl: "", imageId: "", alt: "", caption: "" }]);

  const update = (i, patch) =>
    onChange(blocks.map((b, idx) => (idx === i ? { ...b, ...patch } : b)));

  const remove = (i) => {
    const b = blocks[i];
    if (b.imagePreview) URL.revokeObjectURL(b.imagePreview);
    onChange(blocks.filter((_, idx) => idx !== i));
  };

  const move = (i, d) => {
    const t = i + d;
    if (t < 0 || t >= blocks.length) return;
    const next = [...blocks];
    [next[i], next[t]] = [next[t], next[i]];
    onChange(next);
  };

  const handleImageFile = (i, file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Chỉ chấp nhận file ảnh"); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("Ảnh tối đa 5MB"); return; }
    const prev = blocks[i]?.imagePreview;
    if (prev) URL.revokeObjectURL(prev);
    update(i, { imageFile: file, imagePreview: URL.createObjectURL(file), imageUrl: "" });
  };

  const inputBase = "w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring";

  return (
    <div className="space-y-3">
      {blocks.length === 0 && (
        <div className="rounded-lg border-2 border-dashed border-border py-10 text-center">
          <p className="text-xs text-muted-foreground mb-2">Chưa có block nào</p>
          <p className="text-[11px] text-muted-foreground">Mỗi block gồm 1 tiêu đề H2 và 1 hình ảnh — render đẹp trên trang sản phẩm</p>
        </div>
      )}

      {blocks.map((block, i) => (
        <div key={i} className="rounded-lg border border-border bg-card overflow-hidden">
          {/* Block header */}
          <div className="flex items-center gap-2 px-3 py-2 bg-muted/50 border-b border-border">
            <GripVertical className="size-3.5 text-muted-foreground/50 flex-shrink-0" />
            <span className="flex-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Block {i + 1}
            </span>
            <button
              type="button"
              onClick={() => move(i, -1)}
              disabled={i === 0}
              className="rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-background disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            >↑</button>
            <button
              type="button"
              onClick={() => move(i, 1)}
              disabled={i === blocks.length - 1}
              className="rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-background disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            >↓</button>
            <button
              type="button"
              onClick={() => remove(i)}
              className="rounded px-2 py-0.5 text-xs text-destructive hover:bg-destructive/10 ml-1 cursor-pointer"
            >✕ Xoá</button>
          </div>

          {/* Block body — 2 col: H2 left, image right */}
          <div className="grid grid-cols-2 gap-0 divide-x divide-border">
            {/* Left: tiêu đề H2 */}
            <div className="p-3 space-y-2">
              <Label className="text-xs text-muted-foreground">H2 Tiêu đề</Label>
              <input
                className={inputBase + " text-sm font-semibold"}
                placeholder="Tiêu đề section..."
                value={block.heading}
                onChange={(e) => update(i, { heading: e.target.value })}
              />
              <Label className="text-xs text-muted-foreground">Caption (hiển thị dưới tiêu đề)</Label>
              <input
                className={inputBase}
                placeholder="Mô tả ngắn cho section..."
                value={block.caption}
                onChange={(e) => update(i, { caption: e.target.value })}
              />
            </div>

            {/* Right: hình ảnh */}
            <div className="p-3 space-y-2">
              <Label className="text-xs text-muted-foreground">Hình ảnh</Label>
              {block.imagePreview || block.imageUrl ? (
                <div className="relative">
                  <img
                    src={block.imagePreview || block.imageUrl}
                    alt={block.alt || "preview"}
                    className="w-full rounded-md border border-border object-cover bg-muted/30"
                    style={{ maxHeight: 140 }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (block.imagePreview) URL.revokeObjectURL(block.imagePreview);
                      update(i, { imageFile: null, imagePreview: null, imageUrl: "", imageId: block.imageFile ? (block.imageId || "") : "" });
                    }}
                    className="absolute top-1.5 right-1.5 rounded-full bg-black/60 p-1 text-white hover:bg-black/80 cursor-pointer"
                  >
                    <X className="size-3" />
                  </button>
                  {block.imageFile && (
                    <span className="absolute bottom-1.5 left-1.5 rounded bg-amber-500/80 px-2 py-0.5 text-[9px] text-white">
                      chờ lưu
                    </span>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRefs.current[i]?.click()}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-muted-foreground/30 bg-muted/20 py-6 hover:border-primary/50 hover:bg-muted/40 transition-colors cursor-pointer"
                >
                  <Upload className="size-5 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Nhấn để chọn ảnh</span>
                </button>
              )}
              <input
                ref={(el) => (fileInputRefs.current[i] = el)}
                type="file" accept="image/*" className="hidden"
                onChange={(e) => handleImageFile(i, e.target.files?.[0])}
              />
              <input
                className={inputBase + " text-xs"}
                placeholder="Alt text (mô tả ảnh để SEO)"
                value={block.alt}
                onChange={(e) => update(i, { alt: e.target.value })}
              />
            </div>
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={addBlock}
        className="w-full rounded-lg border-2 border-dashed border-border py-3 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors flex items-center justify-center gap-2 cursor-pointer"
      >
        <Plus className="size-3.5" />
        Thêm block (H2 + Hình ảnh)
      </button>
    </div>
  );
}

// ─── VariantCard ──────────────────────────────────────────────────────────────

function VariantCard({ index: i, register, errors, watch, setValue, onRemove }) {
  const localImages    = watch(`variants.${i}._localImages`) || [];
  const uploadedImages = watch(`variants.${i}.images`)       || [];
  const uploadedIds    = watch(`variants.${i}.imageIds`)     || [];
  const fileInputRef   = useRef(null);

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    const valid = files.filter((f) => f.type.startsWith("image/") && f.size <= 5 * 1024 * 1024);
    if (valid.length !== files.length) toast.error("Một số ảnh bị bỏ qua (chỉ nhận ảnh ≤ 5MB)");
    const newLocal = valid.map((f) => ({ file: f, preview: URL.createObjectURL(f) }));
    setValue(`variants.${i}._localImages`, [...localImages, ...newLocal]);
    e.target.value = "";
  };

  const removeLocal    = (idx) => { URL.revokeObjectURL(localImages[idx].preview); setValue(`variants.${i}._localImages`, localImages.filter((_, j) => j !== idx)); };
  const removeUploaded = (idx) => { setValue(`variants.${i}.images`, uploadedImages.filter((_, j) => j !== idx)); setValue(`variants.${i}.imageIds`, uploadedIds.filter((_, j) => j !== idx)); };

  return (
    <div className="rounded-lg border border-border bg-card p-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-muted-foreground">Biến thể {i + 1}</p>
        {onRemove && (
          <button type="button" onClick={onRemove} className="text-xs text-destructive hover:underline cursor-pointer">Xoá</button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <F label="Màu sắc *" error={errors.variants?.[i]?.color?.message}>
          <Input placeholder="Đen Titan" {...register(`variants.${i}.color`)} />
        </F>
        <F label="Dung lượng *" error={errors.variants?.[i]?.storage?.message}>
          <Input placeholder="256GB" {...register(`variants.${i}.storage`)} />
        </F>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <F label="Giá bán *" error={errors.variants?.[i]?.price?.message}>
          <Input type="number" placeholder="29990000" {...register(`variants.${i}.price`)} />
        </F>
        <F label="Giá gốc">
          <Input type="number" placeholder="32000000" {...register(`variants.${i}.comparePrice`)} />
        </F>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <F label="Tồn kho *" error={errors.variants?.[i]?.stock?.message}>
          <Input type="number" {...register(`variants.${i}.stock`)} />
        </F>
        <F label="SKU">
          <Input placeholder="APL-IP16P-BLK-256" {...register(`variants.${i}.sku`)} />
        </F>
      </div>

      {/* Ảnh biến thể */}
      <div className="space-y-1.5">
        <Label className="text-xs">Ảnh biến thể</Label>
        <div className="flex flex-wrap gap-2">
          {uploadedImages.map((url, idx) => (
            <div key={`up-${idx}`} className="relative h-14 w-14 overflow-hidden rounded-md border border-border bg-muted">
              <img src={url} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => removeUploaded(idx)}
                className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80 cursor-pointer"
              >
                <X className="size-2.5" />
              </button>
            </div>
          ))}
          {localImages.map((item, idx) => (
            <div key={`local-${idx}`} className="relative h-14 w-14 overflow-hidden rounded-md border-2 border-dashed border-amber-400 bg-muted">
              <img src={item.preview} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => removeLocal(idx)}
                className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80 cursor-pointer"
              >
                <X className="size-2.5" />
              </button>
              <span className="absolute bottom-0 left-0 right-0 bg-amber-500/80 text-center text-[8px] text-white py-0.5">chờ lưu</span>
            </div>
          ))}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-14 w-14 flex-col items-center justify-center rounded-md border-2 border-dashed border-muted-foreground/30 bg-muted/20 hover:border-primary/50 hover:bg-muted/40 transition-colors gap-1 cursor-pointer"
          >
            <Upload className="size-3.5 text-muted-foreground" />
            <span className="text-[9px] text-muted-foreground">Thêm</span>
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFileSelect} />
        </div>
      </div>
    </div>
  );
}

// ─── DEFAULT VALUES ───────────────────────────────────────────────────────────

const DEFAULT_VALUES = {
  name: "", brand: "", originType: "chinh_hang_vna", regionCode: "",
  status: "draft",
  _thumbnailFile: null, thumbnail: "", thumbnailId: "",
  tags: "",
  specs: {
    screen: "", chipset: "", ram: "", battery: "", charging: "",
    camera: "", frontCamera: "", os: "", sim: "", connectivity: "",
    dimensions: "", weight: "", waterResistance: "",
  },
  variants: [{ color: "", storage: "", price: "", comparePrice: "", stock: 0, sku: "", _localImages: [], images: [], imageIds: [] }],
};

// ─── MAIN FORM ────────────────────────────────────────────────────────────────

export function CreateProductForm({ brands = [], defaultValues, onSubmit, loading }) {
  // descBlocks: array of { heading, imageFile, imagePreview, imageUrl, imageId, alt, caption }
  const [descBlocks, setDescBlocks] = useState(() => {
    if (!Array.isArray(defaultValues?.description)) return [];
    const raw = defaultValues.description;
    const composed = [];
    let i = 0;
    while (i < raw.length) {
      const b = raw[i];
      if (b.type === "heading") {
        const next = raw[i + 1];
        if (next?.type === "image") {
          composed.push({ heading: b.content || "", imageFile: null, imagePreview: null, imageUrl: next.content || "", imageId: next.imageId || "", alt: next.alt || "", caption: next.caption || b.caption || "" });
          i += 2;
        } else {
          composed.push({ heading: b.content || "", imageFile: null, imagePreview: null, imageUrl: "", imageId: "", alt: "", caption: b.caption || "" });
          i++;
        }
      } else if (b.type === "heading_image") {
        composed.push({ heading: b.heading || "", imageFile: null, imagePreview: null, imageUrl: b.imageUrl || "", imageId: b.imageId || "", alt: b.alt || "", caption: b.caption || "" });
        i++;
      } else {
        i++;
      }
    }
    return composed;
  });

  const [uploading,    setUploading]    = useState(false);
  const [thumbPreview, setThumbPreview] = useState(null);
  const [galleryUploaded, setGalleryUploaded] = useState(defaultValues?.images    || []);
  const [galleryIds,      setGalleryIds]      = useState(defaultValues?.imageIds  || []);
  const [galleryLocal,    setGalleryLocal]    = useState([]);

  const {
    register, control, handleSubmit, watch, setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: defaultValues
      ? { ...DEFAULT_VALUES, ...defaultValues, _thumbnailFile: null }
      : DEFAULT_VALUES,
  });

  const { fields, append, remove } = useFieldArray({ control, name: "variants" });
  const originType = watch("originType");
  const thumbnail  = watch("thumbnail");

  // ── Gallery helpers ────────────────────────────────────────────────────────

  const addGalleryFiles = (newItems) => setGalleryLocal((prev) => [...prev, ...newItems]);

  const removeGalleryUploaded = (idx) => {
    setGalleryUploaded((prev) => prev.filter((_, j) => j !== idx));
    setGalleryIds((prev) => prev.filter((_, j) => j !== idx));
  };

  const removeGalleryLocal = (idx) => {
    URL.revokeObjectURL(galleryLocal[idx].preview);
    setGalleryLocal((prev) => prev.filter((_, j) => j !== idx));
  };

  // ── Submit with upload ─────────────────────────────────────────────────────

  const handleSubmitWrapper = async (data) => {
    setUploading(true);
    try {
      // 1. Upload thumbnail
      let finalThumbnail   = data.thumbnail   || "";
      let finalThumbnailId = data.thumbnailId || "";
      if (data._thumbnailFile) {
        const res = await uploadFile(data._thumbnailFile, "phone-shop/products");
        finalThumbnail   = res.url;
        finalThumbnailId = res.publicId;
      }

      // 2. Upload gallery images
      let finalImages   = [...galleryUploaded];
      let finalImageIds = [...galleryIds];
      for (const item of galleryLocal) {
        const res = await uploadFile(item.file, "phone-shop/products/gallery");
        finalImages.push(res.url);
        finalImageIds.push(res.publicId);
      }

      // 3. Upload description block images
      const finalBlocks = [];
      for (const block of descBlocks) {
        finalBlocks.push({ type: "heading", content: block.heading, imageId: "", alt: "", caption: block.caption || "" });
        if (block.imageFile) {
          const res = await uploadFile(block.imageFile, "phone-shop/descriptions");
          finalBlocks.push({ type: "image", content: res.url, imageId: res.publicId, alt: block.alt || "", caption: "" });
        } else if (block.imageUrl) {
          finalBlocks.push({ type: "image", content: block.imageUrl, imageId: block.imageId || "", alt: block.alt || "", caption: "" });
        }
      }

      // 4. Upload variant images
      const finalVariants = await Promise.all(
        data.variants.map(async (variant) => {
          const localImgs = variant._localImages || [];
          let newUrls = [...(variant.images   || [])];
          let newIds  = [...(variant.imageIds || [])];
          for (const item of localImgs) {
            const res = await uploadFile(item.file, "phone-shop/variants");
            newUrls.push(res.url);
            newIds.push(res.publicId);
          }
          const { _localImages, ...rest } = variant;
          return { ...rest, images: newUrls, imageIds: newIds };
        })
      );

      // 5. Submit
      onSubmit({
        ...data,
        _thumbnailFile: undefined,
        thumbnail:    finalThumbnail,
        thumbnailId:  finalThumbnailId,
        images:       finalImages,
        imageIds:     finalImageIds,
        description:  finalBlocks,
        variants:     finalVariants,
      });
    } catch (err) {
      console.error(err);
      toast.error("Lỗi upload ảnh, vui lòng thử lại");
    } finally {
      setUploading(false);
    }
  };

  const isSubmitting = loading || uploading;

  return (
    <form onSubmit={handleSubmit(handleSubmitWrapper)} className="flex flex-col h-full overflow-hidden">
      {/* Two-column layout: left = main info, right = variants */}
      <div className="grid grid-cols-5 gap-0 divide-x divide-border flex-1 overflow-hidden">

        {/* ── LEFT COLUMN (3/5) ─────────────────────────────────────────── */}
        <div className="col-span-3 p-5 space-y-5 overflow-y-auto">

          {/* Thông tin cơ bản */}
          <div className="space-y-3">
            <SectionLabel>Thông tin cơ bản</SectionLabel>

            <div className={grid2}>
              <F label="Tên sản phẩm *" error={errors.name?.message}>
                <Input placeholder="iPhone 16 Pro" {...register("name")} />
              </F>
              <F label="Thương hiệu *" error={errors.brand?.message}>
                <Select value={watch("brand")} onValueChange={(v) => setValue("brand", v)}>
                  <SelectTrigger><SelectValue placeholder="Chọn hãng" /></SelectTrigger>
                  <SelectContent>
                    {brands.map((b) => <SelectItem key={b._id} value={b._id}>{b.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </F>
            </div>

            <div className={grid2}>
              <F label="Loại hàng *" error={errors.originType?.message}>
                <Select value={watch("originType")} onValueChange={(v) => { setValue("originType", v); if (v !== "nhap_khau") setValue("regionCode", ""); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="chinh_hang_vna">Chính hãng VN/A</SelectItem>
                    <SelectItem value="nhap_khau">Hàng xách tay</SelectItem>
                  </SelectContent>
                </Select>
              </F>
              <F label="Region Code" error={errors.regionCode?.message}>
                <Select
                  value={watch("regionCode") || ""}
                  onValueChange={(v) => setValue("regionCode", v)}
                  disabled={originType !== "nhap_khau"}
                >
                  <SelectTrigger className={originType !== "nhap_khau" ? "opacity-50 cursor-not-allowed" : ""}>
                    <SelectValue placeholder={originType !== "nhap_khau" ? "— Chỉ áp dụng hàng NK —" : "Chọn region code"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LL/A">LL/A — Mỹ</SelectItem>
                    <SelectItem value="ZP/A">ZP/A — Hồng Kông</SelectItem>
                    <SelectItem value="J/A">J/A — Nhật Bản</SelectItem>
                  </SelectContent>
                </Select>
              </F>
            </div>

            <div className={grid2}>
              <F label="Tags (cách nhau dấu phẩy)">
                <Input placeholder="5g, flagship, mới" {...register("tags")} />
              </F>
              <F label="Trạng thái">
                <Select value={watch("status")} onValueChange={(v) => setValue("status", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Bản nháp</SelectItem>
                    <SelectItem value="published">Công khai</SelectItem>
                    <SelectItem value="discontinued">Ngừng bán</SelectItem>
                  </SelectContent>
                </Select>
              </F>
            </div>

            {/* Thumbnail */}
            <F label="Ảnh đại diện (thumbnail 1:1)">
              <div className="flex items-start gap-3">
                <LocalImagePicker
                  value={thumbnail}
                  previewUrl={thumbPreview}
                  className="w-24"
                  aspectClass="aspect-square"
                  onFileSelect={(file) => {
                    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
                    setValue("_thumbnailFile", file);
                    setThumbPreview(URL.createObjectURL(file));
                  }}
                  onRemove={() => {
                    if (thumbPreview) { URL.revokeObjectURL(thumbPreview); setThumbPreview(null); }
                    setValue("_thumbnailFile", null);
                    setValue("thumbnail", "");
                    setValue("thumbnailId", "");
                  }}
                />
                <div className="mt-1 space-y-0.5">
                  <p className="text-xs text-muted-foreground">Ảnh hiển thị trong danh sách. Tỉ lệ 1:1.</p>
                </div>
              </div>
            </F>

            {/* Gallery */}
            <F label="Ảnh sản phẩm (gallery — nhiều ảnh)">
              <GalleryPicker
                uploadedImages={galleryUploaded}
                uploadedImageIds={galleryIds}
                localFiles={galleryLocal}
                onAddFiles={addGalleryFiles}
                onRemoveUploaded={removeGalleryUploaded}
                onRemoveLocal={removeGalleryLocal}
              />
            </F>
          </div>

          {/* Thông số kỹ thuật */}
          <div className="space-y-3">
            <SectionLabel>Thông số kỹ thuật</SectionLabel>
            <div className={grid2}>
              <F label="Màn hình"><Input placeholder="6.7 inch AMOLED 120Hz" {...register("specs.screen")} /></F>
              <F label="Chip"><Input placeholder="A18 Pro" {...register("specs.chipset")} /></F>
            </div>
            <div className={grid3}>
              <F label="RAM"><Input placeholder="8GB" {...register("specs.ram")} /></F>
              <F label="Pin"><Input placeholder="5000mAh" {...register("specs.battery")} /></F>
              <F label="Sạc"><Input placeholder="67W" {...register("specs.charging")} /></F>
            </div>
            <div className={grid2}>
              <F label="Camera sau"><Input placeholder="50MP + 12MP" {...register("specs.camera")} /></F>
              <F label="Camera trước"><Input placeholder="12MP" {...register("specs.frontCamera")} /></F>
            </div>
            <div className={grid3}>
              <F label="OS"><Input placeholder="iOS 18" {...register("specs.os")} /></F>
              <F label="SIM"><Input placeholder="eSIM + Nano" {...register("specs.sim")} /></F>
              <F label="Kết nối"><Input placeholder="5G, WiFi 7, NFC" {...register("specs.connectivity")} /></F>
            </div>
            <div className={grid3}>
              <F label="Kích thước"><Input placeholder="160 x 77 x 8mm" {...register("specs.dimensions")} /></F>
              <F label="Trọng lượng (g)"><Input type="number" placeholder="227" {...register("specs.weight")} /></F>
              <F label="Kháng nước"><Input placeholder="IP68" {...register("specs.waterResistance")} /></F>
            </div>
          </div>

          {/* Mô tả — Block Editor */}
          <div className="space-y-3">
            <div>
              <SectionLabel>Mô tả sản phẩm</SectionLabel>
              <p className="text-[11px] text-muted-foreground mt-1">
                Mỗi block gồm 1 tiêu đề H2 và 1 hình ảnh, sẽ render thành tile đẹp trên trang sản phẩm.
              </p>
            </div>
            <BlockEditor blocks={descBlocks} onChange={setDescBlocks} />
          </div>
        </div>

        {/* ── RIGHT COLUMN (2/5) — Variants 2-per-row ───────────────── */}
        <div className="col-span-2 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30 flex-shrink-0">
            <SectionLabel>Biến thể ({fields.length})</SectionLabel>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ color: "", storage: "", price: "", comparePrice: "", stock: 0, sku: "", _localImages: [], images: [], imageIds: [] })}
            >
              <Plus className="size-3.5 mr-1" /> Thêm
            </Button>
          </div>
          {errors.variants?.root && (
            <p className="text-xs text-destructive px-4 py-1">{errors.variants.root.message}</p>
          )}
          <div className="flex-1 overflow-y-auto p-3">
            <div className="grid grid-cols-2 gap-3">
              {fields.map((f, i) => (
                <VariantCard
                  key={f.id}
                  index={i}
                  register={register}
                  errors={errors}
                  watch={watch}
                  setValue={setValue}
                  onRemove={fields.length > 1 ? () => remove(i) : null}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Submit bar ──────────────────────────────────────────────────── */}
      <div className="px-5 py-3 border-t border-border bg-muted/20 flex-shrink-0">
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {uploading ? (
            <span className="flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" /> Đang upload ảnh...
            </span>
          ) : loading ? "Đang lưu..." : "Lưu sản phẩm"}
        </Button>
      </div>
    </form>
  );
}