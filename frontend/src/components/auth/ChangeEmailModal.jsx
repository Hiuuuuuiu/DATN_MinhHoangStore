/**
 * ChangeEmailModal.jsx
 *
 * Đổi email cho tài khoản local (không phải Google).
 * Flow:
 *  1. User nhập email mới → POST /api/auth/send-change-email-otp
 *     → OTP 6 số gửi đến email MỚI, lưu pendingEmail vào DB
 *  2. User nhập OTP → POST /api/auth/change-email
 *     → Email được cập nhật, fetchMe() reload user
 */
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Loader2, Mail, ShieldCheck, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { authService } from "@/services/authService";

export function ChangeEmailModal({ open, onClose, onSuccess, currentEmail }) {
  const [step,      setStep]      = useState("input");  // "input" | "otp"
  const [newEmail,  setNewEmail]  = useState("");
  const [otp,       setOtp]       = useState("");
  const [sentTo,    setSentTo]    = useState("");
  const [loading,   setLoading]   = useState(false);
  const [countdown, setCountdown] = useState(0);
  const timerRef = useRef(null);

  // Reset khi mở lại
  useEffect(() => {
    if (open) {
      setStep("input");
      setNewEmail("");
      setOtp("");
      setSentTo("");
      setCountdown(0);
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [open]);

  const startCountdown = (seconds = 60) => {
    setCountdown(seconds);
    timerRef.current = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) { clearInterval(timerRef.current); return 0; }
        return c - 1;
      });
    }, 1000);
  };

  // Bước 1: gửi OTP đến email mới
  const handleSendOtp = async () => {
    if (!newEmail.trim()) { toast.error("Vui lòng nhập email mới"); return; }
    setLoading(true);
    try {
      const data = await authService.sendChangeEmailOtp(newEmail.trim());
      setSentTo(data.sentTo || newEmail.trim());
      setStep("otp");
      startCountdown(60);
      toast.success(data.message || "Mã OTP đã được gửi!");
    } catch (err) {
      toast.error(err.response?.data?.message || "Không thể gửi OTP, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  };

  // Bước 2: xác thực OTP → đổi email
  const handleVerifyOtp = async () => {
    if (otp.length !== 6) { toast.error("Vui lòng nhập đủ 6 chữ số"); return; }
    setLoading(true);
    try {
      const data = await authService.changeEmail(otp);
      toast.success(data.message || "Đổi email thành công!");
      onSuccess(data.user);
      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || "Xác thực thất bại";
      toast.error(msg);
      if (msg.includes("hết hạn")) {
        setStep("input");
        setOtp("");
        if (timerRef.current) clearInterval(timerRef.current);
        setCountdown(0);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    setStep("input");
    setOtp("");
    if (timerRef.current) clearInterval(timerRef.current);
    setCountdown(0);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-violet-500" />
            Đổi địa chỉ email
          </DialogTitle>
        </DialogHeader>

        {step === "input" ? (
          <div className="space-y-5 mt-1">
            {/* Email hiện tại */}
            <div className="bg-slate-50 rounded-xl p-3 text-sm text-slate-500 border border-slate-100">
              <span className="font-medium text-slate-700">Email hiện tại: </span>
              {currentEmail}
            </div>

            {/* Nhập email mới */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Email mới</label>
              <Input
                type="email"
                placeholder="example@gmail.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && !loading && handleSendOtp()}
              />
              <p className="text-xs text-slate-400">
                Mã OTP 6 số sẽ được gửi đến địa chỉ email mới để xác nhận.
              </p>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose} className="flex-1" disabled={loading}>
                Hủy
              </Button>
              <Button
                className="flex-1"
                style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}
                onClick={handleSendOtp}
                disabled={loading || !newEmail.trim()}
              >
                {loading
                  ? <Loader2 size={15} className="animate-spin mr-1.5" />
                  : <Mail size={15} className="mr-1.5" />}
                Gửi mã OTP
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5 mt-1">
            {/* Thông tin */}
            <div className="bg-violet-50 rounded-xl p-4 flex gap-3">
              <Mail size={18} className="text-violet-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-800 mb-1">Kiểm tra hộp thư của bạn</p>
                <p className="text-sm text-slate-500">Mã OTP đã được gửi đến:</p>
                <p className="text-sm font-bold text-violet-700 mt-1 break-all">{sentTo}</p>
              </div>
            </div>

            {/* Nhập OTP */}
            <div className="space-y-2">
              <Input
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="● ● ● ● ● ●"
                className="text-center text-3xl font-black tracking-[0.6em] h-16"
                maxLength={6}
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && otp.length === 6 && !loading && handleVerifyOtp()}
              />
              <div className="flex items-center justify-between text-xs px-1">
                <span className="text-slate-400">
                  {countdown > 0 ? `Gửi lại sau ${countdown}s` : ""}
                </span>
                {countdown === 0 && (
                  <button
                    onClick={handleBack}
                    className="text-violet-600 hover:text-violet-800 font-semibold cursor-pointer"
                  >
                    Gửi lại OTP
                  </button>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={handleBack} className="flex-1" disabled={loading}>
                <ArrowLeft size={13} className="mr-1" /> Quay lại
              </Button>
              <Button
                className="flex-1"
                style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}
                onClick={handleVerifyOtp}
                disabled={loading || otp.length !== 6}
              >
                {loading && <Loader2 size={15} className="animate-spin mr-1.5" />}
                Xác nhận đổi email
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
