import { AlertTriangle, Info, Trash2, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent } from "./dialog";
import { Button } from "./button";
import { cn } from "@/lib/utils";

const VARIANTS = {
  danger: {
    icon: Trash2,
    iconBg: "bg-red-100 dark:bg-red-900/30",
    iconColor: "text-red-600 dark:text-red-400",
    confirmClass: "bg-red-600 hover:bg-red-700 text-white border-transparent",
  },
  warning: {
    icon: AlertTriangle,
    iconBg: "bg-amber-100 dark:bg-amber-900/30",
    iconColor: "text-amber-600 dark:text-amber-400",
    confirmClass: "bg-amber-500 hover:bg-amber-600 text-white border-transparent",
  },
  info: {
    icon: Info,
    iconBg: "bg-blue-100 dark:bg-blue-900/30",
    iconColor: "text-blue-600 dark:text-blue-400",
    confirmClass: "bg-blue-600 hover:bg-blue-700 text-white border-transparent",
  },
  success: {
    icon: CheckCircle2,
    iconBg: "bg-emerald-100 dark:bg-emerald-900/30",
    iconColor: "text-emerald-600 dark:text-emerald-400",
    confirmClass: "bg-emerald-600 hover:bg-emerald-700 text-white border-transparent",
  },
};

/**
 * ConfirmModal — thay thế window.confirm()
 *
 * Props:
 *   open         boolean
 *   onClose      () => void
 *   onConfirm    () => void | Promise
 *   title        string
 *   description  string | ReactNode
 *   confirmLabel string  (mặc định: "Xác nhận")
 *   cancelLabel  string  (mặc định: "Huỷ")
 *   variant      "danger" | "warning" | "info" | "success"  (mặc định: "warning")
 *   loading      boolean
 */
export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title = "Xác nhận",
  description,
  confirmLabel = "Xác nhận",
  cancelLabel = "Huỷ",
  variant = "warning",
  loading = false,
}) {
  const v = VARIANTS[variant] || VARIANTS.warning;
  const Icon = v.icon;

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-w-sm p-0 overflow-hidden">
        {/* Body */}
        <div className="flex flex-col items-center text-center gap-3 px-6 pt-8 pb-6">
          {/* Icon */}
          <div className={cn("rounded-full p-3.5", v.iconBg)}>
            <Icon className={cn("size-6", v.iconColor)} />
          </div>

          {/* Text */}
          <div className="space-y-1.5">
            <p className="text-base font-semibold text-foreground">{title}</p>
            {description && (
              <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex border-t border-border/60">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 py-3.5 text-sm font-medium text-muted-foreground hover:bg-muted/60 transition-colors border-r border-border/60 disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={cn(
              "flex-1 py-3.5 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer",
              variant === "danger"
                ? "text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                : variant === "warning"
                ? "text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                : "text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
            )}
          >
            {loading ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="size-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Đang xử lý...
              </span>
            ) : (
              confirmLabel
            )}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
