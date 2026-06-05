import nodemailer from "nodemailer";
import { ORDER_STATUS_LABEL } from "../utils/orderStatus.js";

// ─── Tạo transporter Gmail mỗi lần gọi (đảm bảo env đã load) ─────────────────
function getTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) {
    throw new Error("GMAIL_USER hoặc GMAIL_APP_PASSWORD chưa được cấu hình trong .env");
  }
  return nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
}

const FROM = () => `"Minh Hoang Store" <${process.env.GMAIL_USER}>`;

const formatPrice = (n) => n?.toLocaleString("vi-VN") + "đ";

const statusLabel = ORDER_STATUS_LABEL;

const buildItemsHTML = (items) =>
  items.map(item => `
    <tr>
      <td style="padding:8px 0;border-bottom:1px solid #f0f0f0">
        <strong>${item.name}</strong><br/>
        <small style="color:#888">${item.color} / ${item.storage}</small>
      </td>
      <td style="text-align:center;padding:8px">${item.quantity}</td>
      <td style="text-align:right;padding:8px">${formatPrice(item.price)}</td>
    </tr>
  `).join("");

export const sendOrderConfirmationEmail = async ({ to, order, user }) => {
  const html = `
  <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#333">
    <div style="background:#6d28d9;padding:24px;text-align:center">
      <h1 style="color:#fff;margin:0;font-size:22px">📱 Minh Hoang Store</h1>
    </div>
    <div style="padding:24px">
      <h2 style="color:#6d28d9">Xác nhận đơn hàng ${order.orderCode}</h2>
      <p>Xin chào <strong>${user?.displayName || "bạn"}</strong>, đơn hàng của bạn đã được tiếp nhận!</p>

      <table style="width:100%;border-collapse:collapse">
        <thead>
          <tr style="background:#f9f9f9">
            <th style="text-align:left;padding:8px">Sản phẩm</th>
            <th style="padding:8px">SL</th>
            <th style="text-align:right;padding:8px">Giá</th>
          </tr>
        </thead>
        <tbody>${buildItemsHTML(order.items)}</tbody>
      </table>

      <div style="margin-top:16px;text-align:right">
        <p>Tạm tính: <strong>${formatPrice(order.subtotal)}</strong></p>
        ${order.discount > 0 ? `<p style="color:green">Giảm giá: -<strong>${formatPrice(order.discount)}</strong></p>` : ""}
        <p>Phí ship: <strong>${formatPrice(order.shippingFee)}</strong></p>
        <p style="font-size:18px">Tổng cộng: <strong style="color:#6d28d9">${formatPrice(order.total)}</strong></p>
      </div>

      <hr style="margin:24px 0;border:none;border-top:1px solid #eee"/>
      <p><strong>Địa chỉ giao hàng:</strong><br/>
        ${order.shippingAddress.fullName} — ${order.shippingAddress.phone}<br/>
        ${order.shippingAddress.detail}, ${order.shippingAddress.ward}, ${order.shippingAddress.district}, ${order.shippingAddress.province}
      </p>
      <p><strong>Phương thức thanh toán:</strong> ${order.paymentMethod === "cod" ? "Thanh toán khi nhận hàng (COD)" : order.paymentMethod.toUpperCase()}</p>
    </div>
    <div style="background:#f9f9f9;padding:16px;text-align:center;color:#888;font-size:12px">
      Cảm ơn bạn đã mua hàng tại Minh Hoang Store!
    </div>
  </div>`;

  await getTransporter().sendMail({
    from:    FROM(),
    to,
    subject: `✅ Xác nhận đơn hàng ${order.orderCode} — Minh Hoang Store`,
    html,
  });
};

export const sendOrderStatusEmail = async ({ to, order }) => {
  const label = statusLabel[order.status] || order.status;
  const html = `
  <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#333">
    <div style="background:#6d28d9;padding:24px;text-align:center">
      <h1 style="color:#fff;margin:0;font-size:22px">📱 Minh Hoang Store</h1>
    </div>
    <div style="padding:24px">
      <h2>Cập nhật đơn hàng ${order.orderCode}</h2>
      <p>Trạng thái đơn hàng của bạn đã được cập nhật:</p>
      <div style="background:#f0e9ff;border-left:4px solid #6d28d9;padding:12px 16px;border-radius:4px">
        <strong style="color:#6d28d9;font-size:18px">${label}</strong>
      </div>
      ${order.status === "cancelled" && order.cancelReason ? `<p style="color:#dc2626">Lý do: ${order.cancelReason}</p>` : ""}
    </div>
    <div style="background:#f9f9f9;padding:16px;text-align:center;color:#888;font-size:12px">
      Minh Hoang Store — Cảm ơn bạn đã tin tưởng!
    </div>
  </div>`;

  await getTransporter().sendMail({
    from:    FROM(),
    to,
    subject: `📦 Đơn hàng ${order.orderCode}: ${label}`,
    html,
  });
};
