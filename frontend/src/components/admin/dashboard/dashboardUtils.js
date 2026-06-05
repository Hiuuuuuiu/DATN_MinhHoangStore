// ─── Shared constants & helpers cho Dashboard ─────────────────────────────────

export const fmt = (n) => (n ?? 0).toLocaleString("vi-VN") + "đ";

export const fmtShort = (n) => {
  if (!n) return "0đ";
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1) + " tỷđ";
  if (n >= 1_000_000)     return (n / 1_000_000).toFixed(1) + " trđ";
  return n.toLocaleString("vi-VN") + "đ";
};

/**
 * Trả về ngày hôm nay theo múi giờ VN (YYYY-MM-DD).
 * Dùng cho default value của date picker và các tham số gửi lên API.
 * Tránh dùng toISOString() vì nó trả về UTC — đêm khuya VN bị lệch ngày.
 */
export const today = () => {
  const now   = new Date();
  const vnNow = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return vnNow.toISOString().slice(0, 10); // YYYY-MM-DD theo VN
};

export const PERIODS = [
  { label: "Hôm nay",  value: "today"  },
  { label: "7 ngày",   value: "7d"     },
  { label: "30 ngày",  value: "30d"    },
  { label: "1 năm",    value: "year"   },
  { label: "Tất cả",   value: "all"    },
  { label: "Tuỳ chọn", value: "custom" },
];

export const STATUS_LABEL = {
  pending:          "Chờ xác nhận",
  confirmed:        "Đã xác nhận",
  shipping:         "Đang giao",
  delivered:        "Đã giao",
  cancelled:        "Đã huỷ",
  cancel_requested: "Chờ xét duyệt hủy",
};

export const STATUS_VARIANT = {
  pending:          "warning",
  confirmed:        "info",
  shipping:         "default",
  delivered:        "success",
  cancelled:        "destructive",
  cancel_requested: "warning",
};

export const STATUS_COLOR = {
  pending:          "#F59E0B",
  confirmed:        "#3B82F6",
  shipping:         "#8B5CF6",
  delivered:        "#10B981",
  cancelled:        "#EF4444",
  cancel_requested: "#F97316",
};

export const STATUS_TABS = [
  { label: "Tất cả",              value: "all"              },
  { label: "Chờ xác nhận",        value: "pending"          },
  { label: "Đã xác nhận",         value: "confirmed"        },
  { label: "Đang giao",           value: "shipping"         },
  { label: "Đã giao",             value: "delivered"        },
  { label: "Chờ xét duyệt hủy",   value: "cancel_requested" },
  { label: "Đã huỷ",              value: "cancelled"        },
];

export function periodToParams(period, customFrom, customTo) {
  if (period === "custom") return { period: "custom", from: customFrom, to: customTo };
  return { period };
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a   = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

/**
 * Tính from/to dạng YYYY-MM-DD từ period shorthand.
 * Trả về date-only string để backend parse đúng theo múi giờ VN.
 * Không tự tính ISO UTC vì sẽ bị lệch ngày.
 */
export function periodToDateRange(period, customFrom, customTo) {
  if (period === "custom") return { fromStr: customFrom, toStr: customTo };

  const todayStr = today(); // YYYY-MM-DD theo VN

  if (period === "today") return { fromStr: todayStr, toStr: todayStr };

  // Tính ngày bắt đầu theo VN
  const vnNow  = new Date(new Date().getTime() + 7 * 60 * 60 * 1000);
  const addDays = (d, n) => {
    const r = new Date(d);
    r.setUTCDate(r.getUTCDate() + n);
    return r.toISOString().slice(0, 10);
  };

  if (period === "7d")   return { fromStr: addDays(vnNow, -7),  toStr: todayStr };
  if (period === "30d")  return { fromStr: addDays(vnNow, -30), toStr: todayStr };
  if (period === "year") {
    const fromStr = `${vnNow.getUTCFullYear()}-01-01`;
    return { fromStr, toStr: todayStr };
  }
  return { fromStr: null, toStr: null }; // "all"
}
