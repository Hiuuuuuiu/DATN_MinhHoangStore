/**
 * dateVN.js — Shared Vietnam timezone date utilities for backend.
 * Single source of truth; used by orderController, exportController.
 */

export const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Trả về đầu ngày (00:00:00) theo giờ VN dưới dạng UTC Date object.
 * Ví dụ: ngày 11/11 theo VN → 2025-11-10T17:00:00.000Z
 * @param {Date} [date]
 * @returns {Date}
 */
export function startOfDayVN(date = new Date()) {
  const vnMs  = date.getTime() + VN_OFFSET_MS;
  const vnDay = new Date(vnMs);
  const y = vnDay.getUTCFullYear();
  const m = vnDay.getUTCMonth();
  const d = vnDay.getUTCDate();
  return new Date(Date.UTC(y, m, d) - VN_OFFSET_MS);
}

/**
 * Parse chuỗi YYYY-MM-DD (từ frontend date-picker VN) thành đầu/cuối ngày theo giờ VN.
 * @param {string} dateStr  - "YYYY-MM-DD"
 * @param {boolean} endOfDay
 * @returns {Date}
 */
export function parseDateVN(dateStr, endOfDay = false) {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (endOfDay) {
    return new Date(Date.UTC(y, m - 1, d, 23 - 7, 59, 59, 999) + VN_OFFSET_MS);
  }
  return new Date(Date.UTC(y, m - 1, d) - VN_OFFSET_MS);
}

/**
 * Kiểm tra chuỗi có phải định dạng YYYY-MM-DD không.
 * @param {string} s
 * @returns {boolean}
 */
export function isDateOnly(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

/**
 * Parse một giá trị date linh hoạt: YYYY-MM-DD hoặc ISO string.
 * @param {string} s
 * @param {boolean} endOfDay - chỉ áp dụng khi s là YYYY-MM-DD
 * @returns {Date}
 */
export function parseFlexDate(s, endOfDay = false) {
  return isDateOnly(s) ? parseDateVN(s, endOfDay) : new Date(s);
}

/**
 * Trả về ngày hôm nay dạng "YYYY-MM-DD" theo giờ VN.
 * @returns {string}
 */
export function todayVNStr() {
  return new Date(new Date().getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}
