import crypto from "crypto";
import nodemailer from "nodemailer";
import User from "../models/User.js";

// Khởi tạo đối tượng truyền tải email sử dụng cấu hình dịch vụ Gmail từ biến môi trường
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

// Định nghĩa thông tin định danh và địa chỉ email của người gửi
const FROM = () => `"MojiStore" <${process.env.GMAIL_USER}>`;

// Mã hóa chuỗi ký tự OTP bằng thuật toán SHA-256 để bảo mật thông tin lưu trữ
function hashOtp(otp) {
  return crypto.createHash("sha256").update(String(otp)).digest("hex");
}

// Tạo mã OTP ngẫu nhiên kèm thời gian hết hạn, lưu bản mã hóa vào tài khoản người dùng và gửi qua email để xác thực
export const sendEmailOtp = async (req, res) => {
  try {
    const user = req.user;

    if (user.authProvider === "google") {
      return res.status(400).json({ message: "Tài khoản Google không cần xác thực email OTP" });
    }

    const otp     = String(Math.floor(100000 + Math.random() * 900000));
    const expires = new Date(Date.now() + 10 * 60 * 1000);

    await User.findByIdAndUpdate(user._id, {
      checkoutOtp:        hashOtp(otp),
      checkoutOtpExpires: expires,
    });

    await getTransporter().sendMail({
      from:    FROM(),
      to:      user.email,
      subject: `[MojiStore] Mã xác thực đặt hàng: ${otp}`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
          <div style="background:#7c3aed;padding:20px 24px;border-radius:12px 12px 0 0;text-align:center">
            <h1 style="color:#fff;margin:0;font-size:20px;font-weight:900">📱 MojiStore</h1>
          </div>
          <div style="background:#fff;padding:28px 24px;border-radius:0 0 12px 12px;border:1px solid #e5e7eb;border-top:none">
            <h2 style="color:#111;margin:0 0 12px;font-size:18px">Xác thực đặt hàng</h2>
            <p style="color:#555;margin:0 0 20px;font-size:15px">
              Mã OTP để xác thực đặt hàng của bạn:
            </p>
            <div style="background:#f5f3ff;border:2px dashed #7c3aed;border-radius:12px;padding:20px;text-align:center;margin:0 0 20px">
              <span style="font-size:40px;font-weight:900;letter-spacing:10px;color:#7c3aed">${otp}</span>
            </div>
            <p style="color:#888;font-size:13px;margin:0">
              ⏱ Mã có hiệu lực trong <strong>10 phút</strong>.<br/>
              🔒 Không chia sẻ mã này với bất kỳ ai.
            </p>
          </div>
        </div>
      `,
    });

    return res.json({
      message: `Mã OTP đã được gửi đến ${user.email}`,
      email:   user.email,
    });
  } catch (err) {
    console.error("sendEmailOtp error:", err);
    return res.status(500).json({ message: "Không thể gửi OTP: " + (err.message || "Lỗi hệ thống") });
  }
};

// So sánh mã OTP người dùng nhập vào với bản mã hóa lưu trữ, xác minh thời hạn hiệu lực và dọn dẹp dữ liệu OTP sau khi thành công
export const verifyEmailOtp = async (req, res) => {
  try {
    const { otp } = req.body;
    if (!otp || String(otp).length !== 6) {
      return res.status(400).json({ message: "OTP phải có 6 chữ số" });
    }

    const user = await User.findById(req.user._id);

    if (!user.checkoutOtp || !user.checkoutOtpExpires) {
      return res.status(400).json({ message: "Chưa yêu cầu OTP. Vui lòng gửi lại." });
    }

    if (new Date() > user.checkoutOtpExpires) {
      return res.status(400).json({ message: "Mã OTP đã hết hạn. Vui lòng gửi lại." });
    }

    if (hashOtp(String(otp)) !== user.checkoutOtp) {
      return res.status(400).json({ message: "Mã OTP không đúng" });
    }

    await User.findByIdAndUpdate(user._id, {
      checkoutOtp:        null,
      checkoutOtpExpires: null,
    });

    return res.json({ message: "Xác thực email thành công! Bạn có thể đặt hàng.", verified: true });
  } catch (err) {
    console.error("verifyEmailOtp error:", err);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};