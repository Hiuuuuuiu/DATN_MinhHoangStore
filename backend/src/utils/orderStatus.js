/**
 * orderStatus.js — Shared order/payment status constants for backend.
 * Single source of truth; used by exportController, email.js, etc.
 */

export const ORDER_STATUS_LABEL = {
  pending:          "Chờ xác nhận",
  confirmed:        "Đã xác nhận",
  shipping:         "Đang giao",
  delivered:        "Đã giao",
  cancelled:        "Đã huỷ",
  cancel_requested: "Chờ xét duyệt hủy",
};

export const PAYMENT_METHOD_LABEL = {
  cod:   "COD",
  vnpay: "VNPAY",
  momo:  "MoMo",
};

/**
 * Danh sách trạng thái bị loại khỏi tính doanh thu.
 */
export const REVENUE_EXCLUDE_STATUSES = ["cancelled", "cancel_requested"];
