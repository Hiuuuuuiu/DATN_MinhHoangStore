import ExcelJS from "exceljs";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import { VN_OFFSET_MS, startOfDayVN, parseDateVN } from "../utils/dateVN.js";
import { ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL } from "../utils/orderStatus.js";

const statusLabel  = ORDER_STATUS_LABEL;
const paymentLabel = PAYMENT_METHOD_LABEL;

function styleHeader(sheet, color = "6D28D9") {
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${color}` } };
  sheet.getRow(1).alignment = { vertical: "middle" };
  sheet.getRow(1).height = 20;
}

// YYYY-MM-DD theo giờ VN
function toVNDateStr(date) {
  return new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Resolve filter params → { from: Date|null, to: Date|null, label: string, fromStr: string, toStr: string }
 * label dạng "DD-MM-YYYY_den_DD-MM-YYYY" để hiển thị rõ khoảng thời gian trong tên file.
 */
function resolveDateRange(query) {
  const { period, from, to } = query;

  // Helper: format Date → DD-MM-YYYY theo giờ VN
  const fmtVN = (d) => {
    const vn = new Date(d.getTime() + VN_OFFSET_MS);
    const dd = String(vn.getUTCDate()).padStart(2, "0");
    const mm = String(vn.getUTCMonth() + 1).padStart(2, "0");
    const yyyy = vn.getUTCFullYear();
    return `${dd}-${mm}-${yyyy}`;
  };

  if (from && to) {
    const fromDate = parseDateVN(from, false);
    const toDate   = parseDateVN(to, true);
    return { from: fromDate, to: toDate, fromStr: from, toStr: to, label: `${from}_den_${to}` };
  }

  if (period === "all") return { from: null, to: null, fromStr: null, toStr: null, label: "tat-ca" };

  const now   = new Date();
  let start   = startOfDayVN();

  if      (period === "7d")   start.setDate(start.getDate() - 7);
  else if (period === "30d")  start.setDate(start.getDate() - 30);
  else if (period === "year") start.setMonth(0, 1);
  // "today" → start đã là đầu ngày VN

  const fromStr = fmtVN(start);
  const toStr   = fmtVN(now);
  return { from: start, to: now, fromStr, toStr, label: `${fromStr}_den_${toStr}` };
}

// ─── Export revenue ────────────────────────────────────────────────────────────
export const exportRevenue = async (req, res) => {
  try {
    const { from, to, label } = resolveDateRange(req.query);

    const filter = { status: { $nin: ["cancelled"] } };
    if (from) filter.createdAt = { $gte: from, ...(to ? { $lte: to } : {}) };

    const orders = await Order.find(filter)
      .populate("user", "displayName email phone")
      .sort({ createdAt: 1 });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "MyShop Admin";

    // ── Sheet 1: Danh sách đơn hàng ──────────────────────────────────────
    const sheet = workbook.addWorksheet("Đơn hàng");
    sheet.columns = [
      { header: "Mã đơn",      key: "orderCode",   width: 22 },
      { header: "Ngày đặt",    key: "date",        width: 22 },
      { header: "Khách hàng",  key: "customer",    width: 26 },
      { header: "Email",       key: "email",       width: 30 },
      { header: "SĐT",         key: "phone",       width: 16 },
      { header: "Tạm tính",    key: "subtotal",    width: 18 },
      { header: "Giảm giá",    key: "discount",    width: 16 },
      { header: "Phí ship",    key: "shippingFee", width: 16 },
      { header: "Tổng cộng",   key: "total",       width: 18 },
      { header: "Thanh toán",  key: "payment",     width: 16 },
      { header: "Trạng thái",  key: "status",      width: 18 },
    ];
    styleHeader(sheet);

    orders.forEach(o => {
      const row = sheet.addRow({
        orderCode:   o.orderCode,
        date:        new Date(o.createdAt).toLocaleString("vi-VN"),
        customer:    o.user?.displayName || "—",
        email:       o.user?.email       || "—",
        phone:       o.user?.phone       || "—",
        subtotal:    o.subtotal,
        discount:    o.discount,
        shippingFee: o.shippingFee,
        total:       o.total,
        payment:     paymentLabel[o.paymentMethod] || o.paymentMethod,
        status:      statusLabel[o.status]         || o.status,
      });
      row.height = 16;
    });
    ["subtotal","discount","shippingFee","total"].forEach(c => {
      sheet.getColumn(c).numFmt = '#,##0 "đ"';
    });

    // Totals row
    const lastRow = orders.length + 2;
    sheet.getCell(`F${lastRow}`).value = { formula: `SUM(F2:F${orders.length + 1})` };
    sheet.getCell(`H${lastRow}`).value = { formula: `SUM(H2:H${orders.length + 1})` };
    sheet.getCell(`I${lastRow}`).value = { formula: `SUM(I2:I${orders.length + 1})` };
    ["F","H","I"].forEach(c => {
      const cell = sheet.getCell(`${c}${lastRow}`);
      cell.font = { bold: true };
      cell.numFmt = '#,##0 "đ"';
    });

    // ── Sheet 2: Tổng hợp theo ngày ──────────────────────────────────────
    const s2 = workbook.addWorksheet("Theo ngày");
    s2.columns = [
      { header: "Ngày",       key: "date",    width: 16 },
      { header: "Số đơn",    key: "count",   width: 12 },
      { header: "Doanh thu", key: "revenue", width: 20 },
      { header: "Giá trị TB",key: "avg",     width: 20 },
    ];
    styleHeader(s2, "059669");

    const byDay = {};
    orders.forEach(o => {
      const d = toVNDateStr(o.createdAt);
      if (!byDay[d]) byDay[d] = { count: 0, revenue: 0 };
      byDay[d].count++;
      byDay[d].revenue += o.total;
    });
    Object.entries(byDay).sort().forEach(([date, v]) => {
      s2.addRow({ date, count: v.count, revenue: v.revenue, avg: Math.round(v.revenue / v.count) });
    });
    ["revenue","avg"].forEach(c => { s2.getColumn(c).numFmt = '#,##0 "đ"'; });

    // ── Sheet 3: Tổng kết ─────────────────────────────────────────────────
    const s3 = workbook.addWorksheet("Tổng kết");
    styleHeader(s3, "DC2626");
    s3.columns = [
      { header: "Chỉ số",  key: "label", width: 30 },
      { header: "Giá trị", key: "value", width: 24 },
    ];
    const totalRev  = orders.reduce((s, o) => s + o.total, 0);
    const totalDisc = orders.reduce((s, o) => s + o.discount, 0);
    s3.addRow({ label: "Tổng đơn hàng",         value: orders.length });
    s3.addRow({ label: "Tổng doanh thu (đ)",     value: totalRev });
    s3.addRow({ label: "Tổng giảm giá (đ)",      value: totalDisc });
    s3.addRow({ label: "Giá trị đơn TB (đ)",     value: orders.length ? Math.round(totalRev / orders.length) : 0 });
    [2,3,4].forEach(r => { s3.getRow(r).getCell(2).numFmt = '#,##0 "đ"'; });

    const filename = `doanh-thu-${label}.xlsx`;
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename=${filename}`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Lỗi xuất file" });
  }
};

// ─── Export products (top/bottom) ─────────────────────────────────────────────
export const exportProducts = async (req, res) => {
  try {
    const { type = "top", limit: lim = 50 } = req.query;
    const { from, to, label } = resolveDateRange(req.query);

    const matchStage = { status: { $nin: ["cancelled"] } };
    if (from) matchStage.createdAt = { $gte: from, ...(to ? { $lte: to } : {}) };

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "MyShop Admin";

    // ── TOP: bán chạy nhất — có variant breakdown ─────────────────────────
    if (type === "top") {
      // Aggregate: gom theo product, đồng thời gom variant-level sales
      const salesRaw = await Order.aggregate([
        { $match: matchStage },
        { $unwind: "$items" },
        { $group: {
          _id:          "$items.product",
          name:         { $first: "$items.name" },
          thumbnail:    { $first: "$items.thumbnail" },
          totalQty:     { $sum: "$items.quantity" },
          totalRevenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
          orderCount:   { $sum: 1 },
          variants:     { $push: {
            color:   "$items.color",
            storage: "$items.storage",
            qty:     "$items.quantity",
            revenue: { $multiply: ["$items.price", "$items.quantity"] },
          }},
        }},
        { $sort: { totalQty: -1 } },
        { $limit: Number(lim) },
      ]);

      // Merge variants per product (group by color+storage)
      const mergeVariants = (arr) => {
        const map = {};
        for (const v of arr) {
          const key = `${v.color || ""}|${v.storage || ""}`;
          if (!map[key]) map[key] = { color: v.color || "—", storage: v.storage || "—", qty: 0, revenue: 0 };
          map[key].qty     += v.qty;
          map[key].revenue += v.revenue;
        }
        return Object.values(map).sort((a, b) => b.qty - a.qty);
      };

      const sheet = workbook.addWorksheet("Sản phẩm bán chạy nhất");
      sheet.columns = [
        { header: "#",              key: "rank",        width: 6  },
        { header: "Sản phẩm",      key: "name",        width: 36 },
        { header: "Tổng đã bán",   key: "totalQty",    width: 14 },
        { header: "Doanh thu",      key: "totalRevenue",width: 22 },
        { header: "Số đơn",        key: "orderCount",  width: 12 },
        { header: "Màu sắc",       key: "color",       width: 16 },
        { header: "Dung lượng",    key: "storage",     width: 14 },
        { header: "SL variant",    key: "variantQty",  width: 13 },
        { header: "DT variant",    key: "variantRev",  width: 20 },
      ];
      styleHeader(sheet, "059669");

      salesRaw.forEach((p, i) => {
        const variants = mergeVariants(p.variants || []);
        if (variants.length === 0) {
          // Sản phẩm không có thông tin variant
          sheet.addRow({
            rank: i + 1, name: p.name,
            totalQty: p.totalQty, totalRevenue: p.totalRevenue, orderCount: p.orderCount,
            color: "—", storage: "—", variantQty: p.totalQty, variantRev: p.totalRevenue,
          });
        } else {
          // Dòng đầu: tổng sản phẩm + variant đầu tiên
          const first = variants[0];
          const firstRow = sheet.addRow({
            rank: i + 1, name: p.name,
            totalQty: p.totalQty, totalRevenue: p.totalRevenue, orderCount: p.orderCount,
            color: first.color, storage: first.storage,
            variantQty: first.qty, variantRev: first.revenue,
          });
          firstRow.font = { bold: false };

          // Dòng tiếp theo: chỉ có variant (không lặp lại tên sản phẩm / tổng)
          for (let vi = 1; vi < variants.length; vi++) {
            const v = variants[vi];
            sheet.addRow({
              rank: "", name: "",
              totalQty: "", totalRevenue: "", orderCount: "",
              color: v.color, storage: v.storage,
              variantQty: v.qty, variantRev: v.revenue,
            });
          }
        }
      });

      // Format tiền
      ["totalRevenue", "variantRev"].forEach(c => {
        sheet.getColumn(c).numFmt = '#,##0 "đ"';
      });

      // Tô màu xen kẽ theo nhóm sản phẩm để dễ đọc
      let rowIdx = 2;
      salesRaw.forEach((p, i) => {
        const varCount = Math.max((mergeVariants(p.variants || [])).length, 1);
        const fillColor = i % 2 === 0 ? "F0FDF4" : "FFFFFF";
        for (let r = 0; r < varCount; r++) {
          const row = sheet.getRow(rowIdx + r);
          row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${fillColor}` } };
        }
        rowIdx += varCount;
      });
    }

    // ── BOTTOM: bán ít nhất — tính cả sản phẩm chưa bán ─────────────────
    if (type === "bottom") {
      // 1. Lấy tất cả sản phẩm published từ Product collection
      const allProducts = await Product.find({ status: "published" }, { name: 1, thumbnail: 1, variants: 1 }).lean();

      // 2. Lấy sales của các sản phẩm đã bán trong kỳ
      const salesRaw = await Order.aggregate([
        { $match: matchStage },
        { $unwind: "$items" },
        { $group: {
          _id:          "$items.product",
          name:         { $first: "$items.name" },
          totalQty:     { $sum: "$items.quantity" },
          totalRevenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
          orderCount:   { $sum: 1 },
        }},
      ]);

      const salesMap = new Map(salesRaw.map(s => [String(s._id), s]));

      // 3. Merge: sản phẩm chưa bán có totalQty = 0
      const merged = allProducts.map(p => {
        const sale = salesMap.get(String(p._id));
        return {
          _id:          p._id,
          name:         p.name,
          totalQty:     sale?.totalQty     ?? 0,
          totalRevenue: sale?.totalRevenue ?? 0,
          orderCount:   sale?.orderCount   ?? 0,
        };
      });

      // 4. Sort tăng dần (bán ít → bán nhiều), lấy top N
      merged.sort((a, b) => a.totalQty - b.totalQty);
      const result = merged.slice(0, Number(lim));

      const sheet = workbook.addWorksheet("Sản phẩm bán ít nhất");
      sheet.columns = [
        { header: "#",              key: "rank",         width: 6  },
        { header: "Sản phẩm",      key: "name",         width: 40 },
        { header: "Đã bán (qty)",  key: "totalQty",     width: 14 },
        { header: "Số đơn",        key: "orderCount",   width: 12 },
        { header: "Doanh thu",     key: "totalRevenue", width: 22 },
        { header: "Trạng thái",    key: "status",       width: 16 },
      ];
      styleHeader(sheet, "DC2626");

      result.forEach((p, i) => {
        const row = sheet.addRow({
          rank:         i + 1,
          name:         p.name,
          totalQty:     p.totalQty,
          orderCount:   p.orderCount,
          totalRevenue: p.totalRevenue,
          status:       p.totalQty === 0 ? "Chưa bán được" : "Đã bán",
        });
        if (p.totalQty === 0) {
          row.getCell("status").font = { color: { argb: "FFDC2626" }, bold: true };
          row.getCell("totalQty").font = { color: { argb: "FFDC2626" } };
        }
      });
      sheet.getColumn("totalRevenue").numFmt = '#,##0 "đ"';
    }

    const filename = `san-pham-${type}-${label}.xlsx`;
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Lỗi xuất file" });
  }
};
