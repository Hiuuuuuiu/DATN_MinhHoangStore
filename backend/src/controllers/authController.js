import bcrypt from "bcrypt";
import User from "../models/User.js";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import Session from "../models/Session.js";
import nodemailer from "nodemailer";

// ─── Nodemailer Gmail transporter (gọi runtime để env đã load xong) ────────────
function getTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) {
    throw new Error("GMAIL_USER hoặc GMAIL_APP_PASSWORD chưa được cấu hình trong .env");
  }
  return nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
}
const MAIL_FROM = () => `"MojiStore" <${process.env.GMAIL_USER}>`;

const ACCESS_TOKEN_TTL    = "30m";
const REFRESH_TOKEN_TTL   = 14 * 24 * 60 * 60 * 1000; // 14 ngày ms

// ── Helpers ───────────────────────────────────────────────────────────────────
async function createSession(userId, res) {
  const accessToken  = jwt.sign(
    { userId },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: ACCESS_TOKEN_TTL }
  );
  const refreshToken = crypto.randomBytes(64).toString("hex");
  await Session.create({
    userId,
    refreshToken,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL),
  });
  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    maxAge: REFRESH_TOKEN_TTL,
  });
  return accessToken;
}

function hashOtp(otp) {
  return crypto.createHash("sha256").update(String(otp)).digest("hex");
}

// ── signUp ─────────────────────────────────────────────────────────────────────
export const signUp = async (req, res) => {
  try {
    const { username, password, email, firstName, lastName } = req.body;
    if (!username || !password || !email || !firstName || !lastName) {
      return res.status(400).json({ message: "Không thể thiếu username, password, email, firstName, và lastName" });
    }
    const duplicate = await User.findOne({ $or: [{ username }, { email }] });
    if (duplicate) {
      if (duplicate.username === username) return res.status(409).json({ message: "username đã tồn tại" });
      return res.status(409).json({ message: "email đã được sử dụng" });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({
      username,
      hashedPassword,
      email,
      displayName: `${firstName} ${lastName}`,
      authProvider: "local",
    });
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi gọi signUp", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

// ── signIn ─────────────────────────────────────────────────────────────────────
export const signIn = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: "Thiếu username hoặc password." });

    const user = await User.findOne({ username });
    if (!user) return res.status(401).json({ message: "username hoặc password không chính xác" });

    if (!user.hashedPassword) {
      return res.status(401).json({ message: "Tài khoản này đăng nhập qua Google, vui lòng dùng phương thức đó" });
    }

    const passwordCorrect = await bcrypt.compare(password, user.hashedPassword);
    if (!passwordCorrect) return res.status(401).json({ message: "username hoặc password không chính xác" });
    if (user.isActive === false) return res.status(403).json({ message: "Tài khoản của bạn đã bị khoá" });

    const accessToken = await createSession(user._id, res);
    return res.status(200).json({ message: `User ${user.displayName} đã logged in!`, accessToken });
  } catch (error) {
    console.error("Lỗi khi gọi signIn", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

// ── Google Sign-In ─────────────────────────────────────────────────────────────
export const googleSignIn = async (req, res) => {
  try {
    const { googleId, email, displayName, avatarUrl, username } = req.body;
    if (!googleId || !email) return res.status(400).json({ message: "Thiếu thông tin Google" });

    let user = await User.findOne({ $or: [{ googleId }, { email }] });

    if (!user) {
      if (!username) {
        return res.status(400).json({ message: "Cần chọn username", needUsername: true });
      }
      const taken = await User.findOne({ username: username.toLowerCase().trim() });
      if (taken) return res.status(409).json({ message: "Username đã được sử dụng", needUsername: true });

      user = await User.create({
        username:     username.toLowerCase().trim(),
        email:        email.toLowerCase(),
        displayName:  displayName || email.split("@")[0],
        avatarUrl,
        googleId,
        authProvider: "google",
      });
    } else if (!user.googleId) {
      user.googleId     = googleId;
      user.authProvider = user.authProvider === "local" ? "local" : "google";
      if (avatarUrl && !user.avatarUrl) user.avatarUrl = avatarUrl;
      await user.save();
    }

    if (user.isActive === false) return res.status(403).json({ message: "Tài khoản của bạn đã bị khoá" });

    const accessToken = await createSession(user._id, res);
    return res.status(200).json({ message: "Đăng nhập Google thành công!", accessToken });
  } catch (error) {
    console.error("Lỗi googleSignIn:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

// ── Verify Password (dùng cho xem username) ────────────────────────────────────
export const verifyPassword = async (req, res) => {
  try {
    const { password } = req.body;
    const user = req.user;

    if (!user.hashedPassword) {
      return res.status(400).json({ message: "Tài khoản không có mật khẩu để xác minh" });
    }

    const ok = await bcrypt.compare(password, user.hashedPassword);
    if (!ok) return res.status(401).json({ message: "Mật khẩu không đúng" });

    return res.json({ verified: true });
  } catch (error) {
    console.error("verifyPassword error:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

// ── sendChangeEmailOtp ─────────────────────────────────────────────────────────
// POST /api/auth/send-change-email-otp
// Gửi OTP 6 số đến EMAIL MỚI mà user muốn đổi sang.
// Chỉ dành cho tài khoản local (không phải Google).
export const sendChangeEmailOtp = async (req, res) => {
  try {
    const user = req.user;

    if (user.authProvider === "google") {
      return res.status(400).json({ message: "Tài khoản Google không thể đổi email tại đây" });
    }

    const { newEmail } = req.body;
    if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      return res.status(400).json({ message: "Email không hợp lệ" });
    }
    if (newEmail.toLowerCase() === user.email.toLowerCase()) {
      return res.status(400).json({ message: "Email mới phải khác email hiện tại" });
    }

    const exists = await User.findOne({ email: newEmail.toLowerCase(), _id: { $ne: user._id } });
    if (exists) {
      return res.status(409).json({ message: "Email này đã được sử dụng bởi tài khoản khác" });
    }

    const otp     = String(Math.floor(100000 + Math.random() * 900000));
    const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 phút

    await User.findByIdAndUpdate(user._id, {
      checkoutOtp:        hashOtp(otp),
      checkoutOtpExpires: expires,
      pendingEmail:       newEmail.toLowerCase(),
    });

    await getTransporter().sendMail({
      from:    MAIL_FROM(),
      to:      newEmail,
      subject: `[MojiStore] Xác nhận đổi email: ${otp}`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
          <div style="background:#7c3aed;padding:20px 24px;border-radius:12px 12px 0 0;text-align:center">
            <h1 style="color:#fff;margin:0;font-size:20px;font-weight:900">📱 MojiStore</h1>
          </div>
          <div style="background:#fff;padding:28px 24px;border-radius:0 0 12px 12px;border:1px solid #e5e7eb;border-top:none">
            <h2 style="color:#111;margin:0 0 12px;font-size:18px">Xác nhận đổi địa chỉ email</h2>
            <p style="color:#555;margin:0 0 8px;font-size:15px">
              Bạn vừa yêu cầu đổi email tài khoản <strong>${user.username}</strong> sang địa chỉ này.
            </p>
            <p style="color:#555;margin:0 0 20px;font-size:15px">Nhập mã OTP bên dưới để xác nhận:</p>
            <div style="background:#f5f3ff;border:2px dashed #7c3aed;border-radius:12px;padding:20px;text-align:center;margin:0 0 20px">
              <span style="font-size:40px;font-weight:900;letter-spacing:10px;color:#7c3aed">${otp}</span>
            </div>
            <p style="color:#888;font-size:13px;margin:0">
              ⏱ Mã có hiệu lực trong <strong>10 phút</strong>.<br/>
              🔒 Nếu bạn không yêu cầu đổi email, hãy bỏ qua tin nhắn này.
            </p>
          </div>
        </div>
      `,
    });

    return res.json({
      message: `Mã OTP đã được gửi đến ${newEmail}`,
      sentTo:  newEmail,
    });
  } catch (err) {
    console.error("sendChangeEmailOtp error:", err);
    return res.status(500).json({ message: "Không thể gửi OTP: " + (err.message || "Lỗi hệ thống") });
  }
};

// ── changeEmail ────────────────────────────────────────────────────────────────
// POST /api/auth/change-email
// Xác thực OTP → đổi email thật sự.
export const changeEmail = async (req, res) => {
  try {
    const { otp } = req.body;
    if (!otp || String(otp).length !== 6) {
      return res.status(400).json({ message: "OTP phải có 6 chữ số" });
    }

    const user = await User.findById(req.user._id);

    if (user.authProvider === "google") {
      return res.status(400).json({ message: "Tài khoản Google không thể đổi email" });
    }

    if (!user.checkoutOtp || !user.checkoutOtpExpires || !user.pendingEmail) {
      return res.status(400).json({ message: "Chưa yêu cầu đổi email hoặc phiên đã hết hạn. Vui lòng thử lại." });
    }

    if (new Date() > user.checkoutOtpExpires) {
      return res.status(400).json({ message: "Mã OTP đã hết hạn. Vui lòng gửi lại." });
    }

    if (hashOtp(String(otp)) !== user.checkoutOtp) {
      return res.status(400).json({ message: "Mã OTP không đúng" });
    }

    // Kiểm tra lần cuối tránh race condition
    const conflict = await User.findOne({ email: user.pendingEmail, _id: { $ne: user._id } });
    if (conflict) {
      await User.findByIdAndUpdate(user._id, {
        checkoutOtp: null, checkoutOtpExpires: null, pendingEmail: null,
      });
      return res.status(409).json({ message: "Email này vừa được sử dụng bởi tài khoản khác" });
    }

    const updated = await User.findByIdAndUpdate(
      user._id,
      {
        email:              user.pendingEmail,
        checkoutOtp:        null,
        checkoutOtpExpires: null,
        pendingEmail:       null,
      },
      { new: true }
    ).select("-hashedPassword");

    return res.json({ message: "Đổi email thành công!", user: updated });
  } catch (err) {
    console.error("changeEmail error:", err);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

// ── signOut ────────────────────────────────────────────────────────────────────
export const signOut = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (token) {
      await Session.deleteOne({ refreshToken: token });
      res.clearCookie("refreshToken");
    }
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi gọi signOut", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

// ── refreshToken ───────────────────────────────────────────────────────────────
export const refreshToken = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) return res.status(401).json({ message: "Token không tồn tại." });

    const session = await Session.findOne({ refreshToken: token });
    if (!session) return res.status(403).json({ message: "Token không hợp lệ hoặc đã hết hạn" });
    if (session.expiresAt < new Date()) return res.status(403).json({ message: "Token đã hết hạn." });

    const accessToken = jwt.sign(
      { userId: session.userId },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: ACCESS_TOKEN_TTL }
    );
    return res.status(200).json({ accessToken });
  } catch (error) {
    console.error("Lỗi khi gọi refreshToken", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
