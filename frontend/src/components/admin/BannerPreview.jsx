import { Image as ImageIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function BannerPreview({ values }) {
  const { imageUrl, title, subtitle, linkLabel, position } = values || {};

  if (!imageUrl && !title) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-2">
        <ImageIcon className="size-10 opacity-30" />
        <p className="text-sm">Chưa có dữ liệu để preview</p>
      </div>
    );
  }

  if (position === "hero" || !position) {
    return (
      <div className="relative w-full rounded-xl overflow-hidden bg-gray-900 aspect-[16/6]">
        {imageUrl && (
          <img src={imageUrl} alt={title} className="absolute inset-0 w-full h-full object-cover opacity-80" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent flex flex-col justify-center px-8">
          {title    && <h2 className="text-white text-2xl font-bold drop-shadow-md">{title}</h2>}
          {subtitle && <p className="text-white/80 text-sm mt-1 drop-shadow">{subtitle}</p>}
          {linkLabel && (
            <button className="mt-3 self-start bg-white text-gray-900 text-sm font-semibold px-4 py-1.5 rounded-lg">
              {linkLabel}
            </button>
          )}
        </div>
        <div className="absolute top-2 right-2">
          <Badge variant="secondary" className="text-[10px]">Hero</Badge>
        </div>
      </div>
    );
  }

  if (position === "promo") {
    return (
      <div className="relative w-full rounded-xl overflow-hidden bg-violet-50 border border-violet-200 aspect-[16/5]">
        <div className="flex h-full">
          {imageUrl && (
            <div className="w-1/3 shrink-0">
              <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
            </div>
          )}
          <div className="flex flex-col justify-center px-6 py-4 gap-1">
            {title    && <h3 className="text-gray-900 text-xl font-bold">{title}</h3>}
            {subtitle && <p className="text-gray-600 text-sm">{subtitle}</p>}
            {linkLabel && (
              <button className="mt-2 self-start bg-violet-600 text-white text-sm font-semibold px-4 py-1.5 rounded-lg">
                {linkLabel}
              </button>
            )}
          </div>
        </div>
        <div className="absolute top-2 right-2">
          <Badge variant="info" className="text-[10px]">Promo</Badge>
        </div>
      </div>
    );
  }

  // Sidebar
  return (
    <div className="relative w-48 mx-auto rounded-xl overflow-hidden bg-gray-100 border border-border">
      {imageUrl && (
        <img src={imageUrl} alt={title} className="w-full aspect-[3/4] object-cover" />
      )}
      <div className="p-3">
        {title    && <p className="text-sm font-semibold text-gray-900">{title}</p>}
        {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
        {linkLabel && (
          <button className="mt-2 w-full bg-primary text-white text-xs font-semibold py-1.5 rounded-lg">
            {linkLabel}
          </button>
        )}
      </div>
      <div className="absolute top-2 right-2">
        <Badge variant="secondary" className="text-[10px]">Sidebar</Badge>
      </div>
    </div>
  );
}
