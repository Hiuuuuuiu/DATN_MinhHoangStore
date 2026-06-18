// @ts-nocheck
import crypto from "crypto";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Cart from "../models/Cart.js";
import Coupon from "../models/Coupon.js";
import PendingVnpayPayment from "../models/PendingVnpayPayment.js";
import { sendOrderConfirmationEmail } from "../libs/email.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Sắp xếp các thuộc tính của một đối tượng theo thứ tự bảng chữ cái của key để chuẩn hóa dữ liệu đầu vào
function sortObject(obj) {
  const sorted = {};
  const keys   = Object.keys(obj).sort();
  for (const k of keys) sorted[k] = obj[k];
  return sorted;
}

// Chuyển đổi một đối tượng Date thành chuỗi định dạng thời gian dạng YYYYMMDDHHmmss theo chuẩn yêu cầu của VNPay
function formatDate(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    date.getFullYear() +
    pad(date.getMonth() + 1) +
    pad(date.getDate()) +
    pad(date.getHours()) +
    pad(date.getMinutes()) +
    pad(date.getSeconds())
  );
}

// Chuyển đổi một đối tượng chứa các tham số thành một chuỗi Query String đã được mã hóa URL
function buildQueryString(params) {
  return Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
}

const buildSignData = buildQueryString;

// Tạo mã băm bảo mật HMAC-SHA512 từ chuỗi dữ liệu đầu vào bằng một khóa bí mật được cung cấp
function signHmac(data, secret) {
  return crypto.createHmac("sha512", secret)
    .update(Buffer.from(data, "utf-8"))
    .digest("hex");
}

// Thực hiện so sánh hai chuỗi mã băm bảo mật mà không phân biệt chữ hoa hay chữ thường để tránh lỗi xác thực
function hashEqual(a, b) {
  if (!a || !b) return false;
  return a.toLowerCase() === b.toLowerCase();
}

// Tạo đơn hàng chính thức từ dữ liệu tạm, trừ số lượng tồn kho của biến thể sản phẩm, xóa giỏ hàng và cập nhật mã giảm giá
async function createConfirmedOrder(pending, transactionNo) {
  const existing = await Order.findOne({ paymentRef: transactionNo });
  if (existing) return existing;

  const { user, orderData } = pending;
  const order = await Order.create({
    user,
    ...orderData,
    paymentStatus: "paid",
    paymentRef:    transactionNo,
    status:        "pending",
    confirmedAt:   new Date(),
  });

  await Promise.all(
    orderData.items.map((item) =>
      Product.updateOne(
        { _id: item.product, "variants._id": item.variantId },
        { $inc: { "variants.$.stock": -item.quantity } }
      )
    )
  );

  await Cart.findOneAndUpdate({ user }, { items: [] });

  if (orderData.coupon) {
    await Coupon.findByIdAndUpdate(orderData.coupon, {
      $inc: { usedCount: 1 },
      $addToSet: { usedBy: user },
    });
  }

  return order;
}

// Tiếp nhận thông tin đơn hàng, lưu bản ghi thanh toán tạm thời, thiết lập các tham số và khởi tạo đường dẫn thanh toán VNPay
export const createVnpayUrl = asyncHandler(async (req, res) => {
  const {
    amount,
    items, shippingAddress, shippingFee, shippingProvider, estimatedDelivery,
    couponCode, coupon, subtotal, discount, total, note,
  } = req.body;

  if (!amount || !items?.length || !shippingAddress) {
    return res.status(400).json({ message: "Thiếu thông tin thanh toán" });
  }

  const tmnCode   = (process.env.VNPAY_TMN_CODE   || "").trim();
  const secretKey = (process.env.VNPAY_HASH_SECRET || "").trim();
  const vnpUrl    = (process.env.VNPAY_URL || "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html").trim();
  const returnUrl = (process.env.VNPAY_RETURN_URL  || "").trim();

  const now        = new Date();
  const createDate = formatDate(now);
  const expireDate = formatDate(new Date(now.getTime() + 15 * 60 * 1000));

  const txnRef = `${Date.now()}${String(req.user._id).slice(-6)}`;

  await PendingVnpayPayment.create({
    txnRef,
    user: req.user._id,
    amount: Math.round(amount),
    orderData: {
      items, shippingAddress,
      shippingFee:       shippingFee   || 0,
      shippingProvider,  estimatedDelivery,
      couponCode,        coupon,
      subtotal:          subtotal      || Math.round(amount),
      discount:          discount      || 0,
      total:             total         || Math.round(amount),
      note,
      paymentMethod: "vnpay",
    },
  });

  const vnpAmount = String(Math.round(amount) * 100);
  const orderInfo = `ThanhToanDonHang_${txnRef}`;
  const ipAddr = (req.ip || "127.0.0.1")
    .replace("::ffff:", "")
    .replace("::1", "127.0.0.1");

  let vnpParams = {
    vnp_Version:    "2.1.0",
    vnp_Command:    "pay",
    vnp_TmnCode:    tmnCode,
    vnp_Locale:     "vn",
    vnp_CurrCode:   "VND",
    vnp_TxnRef:     txnRef,
    vnp_OrderInfo:  orderInfo,
    vnp_OrderType:  "other",
    vnp_Amount:     vnpAmount,
    vnp_ReturnUrl:  returnUrl,
    vnp_IpAddr:     ipAddr,
    vnp_CreateDate: createDate,
    vnp_ExpireDate: expireDate,
  };

  vnpParams = sortObject(vnpParams);

  const signData = buildSignData(vnpParams);
  const signed   = signHmac(signData, secretKey);

  vnpParams.vnp_SecureHash = signed;

  const paymentUrl = `${vnpUrl}?${buildQueryString(vnpParams)}`;

  return res.json({ paymentUrl, txnRef });
});

// Tiếp nhận và xác thực chữ ký cuộc gọi tự động (IPN) từ máy chủ VNPay để cập nhật trạng thái đơn hàng một cách an toàn
export const vnpayIPN = asyncHandler(async (req, res) => {
  const secretKey = (process.env.VNPAY_HASH_SECRET || "").trim();
  let vnpParams   = { ...req.query };

  const secureHash = vnpParams["vnp_SecureHash"];
  delete vnpParams["vnp_SecureHash"];
  delete vnpParams["vnp_SecureHashType"];

  vnpParams = sortObject(vnpParams);

  const signData = buildSignData(vnpParams);
  const signed   = signHmac(signData, secretKey);

  if (!hashEqual(secureHash, signed)) {
    console.error("[VNPay IPN] SIGNATURE MISMATCH — signData:", signData);
    console.error("[VNPay IPN] received (full):", secureHash);
    console.error("[VNPay IPN] computed (full):", signed);
    return res.json({ RspCode: "97", Message: "Checksum failed" });
  }

  const txnRef        = vnpParams["vnp_TxnRef"];
  const responseCode  = vnpParams["vnp_ResponseCode"];
  const transactionNo = vnpParams["vnp_TransactionNo"];

  if (responseCode === "00") {
    const pending = await PendingVnpayPayment.findOne({ txnRef });
    if (!pending) {
      const existing = await Order.findOne({ paymentRef: transactionNo });
      return res.json(existing
        ? { RspCode: "00", Message: "Confirm Success" }
        : { RspCode: "01", Message: "Pending payment not found" }
      );
    }
    try {
      const UserModel = (await import("../models/User.js")).default;
      const userDoc   = await UserModel.findById(pending.user).select("displayName email");
      const order     = await createConfirmedOrder(pending, transactionNo);
      await PendingVnpayPayment.deleteOne({ txnRef });
      if (userDoc) {
        sendOrderConfirmationEmail({ to: userDoc.email, order, user: userDoc })
          .catch((e) => console.error("Email IPN error:", e));
      }
      return res.json({ RspCode: "00", Message: "Confirm Success" });
    } catch (err) {
      console.error("vnpayIPN error:", err);
      return res.json({ RspCode: "99", Message: "Unknown error" });
    }
  } else {
    await PendingVnpayPayment.deleteOne({ txnRef });
    return res.json({ RspCode: "00", Message: "Confirm Success" });
  }
});

// Xử lý và đối soát kết quả phản hồi của VNPay gửi về qua URL chuyển hướng trên trình duyệt (Front-end) để xác nhận đơn hàng thành công hay thất bại
export const vnpayReturn = asyncHandler(async (req, res) => {
  const secretKey = (process.env.VNPAY_HASH_SECRET || "").trim();

  const rawSearch = req.body?.rawSearch || "";
  const searchStr = rawSearch.startsWith("?") ? rawSearch.slice(1) : rawSearch;

  const urlParams = new URLSearchParams(searchStr);
  let vnpParams   = Object.fromEntries(urlParams.entries());

  const secureHash = vnpParams["vnp_SecureHash"];
  delete vnpParams["vnp_SecureHash"];
  delete vnpParams["vnp_SecureHashType"];

  vnpParams = sortObject(vnpParams);

  const signData = buildSignData(vnpParams);
  const signed   = signHmac(signData, secretKey);

  if (!hashEqual(secureHash, signed)) {
    console.error("[VNPay Return] SIGNATURE MISMATCH");
    console.error("[VNPay Return] received case:", secureHash === secureHash?.toLowerCase() ? "lowercase" : "UPPERCASE/mixed");
    return res.status(400).json({ success: false, message: "Chữ ký không hợp lệ" });
  }

  const responseCode  = vnpParams["vnp_ResponseCode"];
  const txnRef        = vnpParams["vnp_TxnRef"];
  const transactionNo = vnpParams["vnp_TransactionNo"];

  if (responseCode === "00") {
    const pending = await PendingVnpayPayment.findOne({ txnRef });

    if (!pending) {
      const existing = await Order.findOne({ paymentRef: transactionNo });
      if (existing) return res.json({ success: true, message: "Thanh toán thành công", orderId: existing._id });
      return res.status(404).json({ success: false, message: "Không tìm thấy thông tin thanh toán" });
    }

    try {
      const UserModel = (await import("../models/User.js")).default;
      const userDoc   = await UserModel.findById(pending.user).select("displayName email");
      const order     = await createConfirmedOrder(pending, transactionNo);
      await PendingVnpayPayment.deleteOne({ txnRef });
      if (userDoc) {
        sendOrderConfirmationEmail({ to: userDoc.email, order, user: userDoc }).catch(() => {});
      }
      return res.json({ success: true, message: "Thanh toán thành công", orderId: order._id });
    } catch (err) {
      console.error("vnpayReturn error:", err);
      return res.status(500).json({ success: false, message: "Lỗi xử lý kết quả thanh toán" });
    }
  } else {
    await PendingVnpayPayment.deleteOne({ txnRef });
    return res.json({
      success: false,
      message: "Thanh toán thất bại hoặc bị huỷ",
      code: responseCode,
    });
  }
});