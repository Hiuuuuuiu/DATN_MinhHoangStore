/**
 * EmailVerifyModal.jsx
 *
 * Xác thực Gmail bằng OTP 6 số khi đặt hàng.
 * Chỉ hiển thị với tài khoản local (không phải Google).
 *
 * Flow:
 *  1. Hiện modal → user bấm "Gửi mã" → POST /api/email-otp/send
 *  2. User nhập OTP nhận được trong email → POST /api/email-otp/verify
 *  3. onVerified() được gọi → CheckoutPage tiếp tục đặt hàng
 *
 * Props:
 *  - open, onClose, onVerified(), userEmail
 */
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Loader2, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import api from "@/lib/axios";

export function EmailVerifyModal({ open, onClose, onVerified, userEmail = "" }) {
  const [step,      setStep]      = useState("info");   // "info" | "otp"
  const [otp,       setOtp]       = useState("");
  const [loading,   setLoading]   = useState(false);
  const [countdown, setCountdown] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    if (open) {
      setStep("info");
      setOtp("");
      setCountdown(0);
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

  const sendOTP = async () => {
    setLoading(true);
    try {
      const { data } = await api.post("/email-otp/send", {}, { withCredentials: true });
      setStep("otp");
      startCountdown(60);
      toast.success(data.message || "Đã gửi mã OTP vào email của bạn");
    } catch (err) {
      toast.error(err.response?.data?.message || "Không thể gửi OTP, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async () => {
    if (otp.length !== 6) { toast.error("Vui lòng nhập đủ 6 chữ số"); return; }
    setLoading(true);
    try {
      await api.post("/email-otp/verify", { otp }, { withCredentials: true });
      toast.success("Xác thực thành công! Đang đặt hàng...");
      onVerified();
      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || "Xác thực thất bại";
      toast.error(msg);
      if (msg.includes("hết hạn")) {
        setStep("info");
        setOtp("");
        if (timerRef.current) clearInterval(timerRef.current);
        setCountdown(0);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = () => {
    setStep("info");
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
            Xác thực email để đặt hàng
          </DialogTitle>
        </DialogHeader>

        {step === "info" ? (
          <div className="space-y-5 mt-1">
            {/* Mô tả */}
            <div className="bg-violet-50 rounded-xl p-4 flex gap-3">
              <Mail size={18} className="text-violet-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-800 mb-1">Xác thực một lần trước khi đặt hàng</p>
                <p className="text-sm text-slate-500">
                  Mã OTP 6 số sẽ được gửi tới email:
                </p>
                <p className="text-sm font-bold text-violet-700 mt-1 break-all">{userEmail}</p>
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose} className="flex-1" disabled={loading}>
                Hủy
              </Button>
              <Button
                className="flex-1"
                style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}
                onClick={sendOTP}
                disabled={loading}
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
            <div className="text-center">
              <p className="text-sm text-slate-500 mb-1">Mã OTP đã gửi đến</p>
              <p className="text-sm font-bold text-slate-800 break-all">{userEmail}</p>
            </div>

            <div className="space-y-2">
              <Input
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="● ● ● ● ● ●"
                className="text-center text-3xl font-black tracking-[0.6em] h-16"
                maxLength={6}
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && otp.length === 6 && !loading && verifyOTP()}
              />
              <div className="flex items-center justify-between text-xs px-1">
                <span className="text-slate-400">
                  {countdown > 0 ? `Gửi lại sau ${countdown}s` : ""}
                </span>
                {countdown === 0 && (
                  <button
                    onClick={handleResend}
                    className="text-violet-600 hover:text-violet-800 font-semibold cursor-pointer"
                  >
                    Gửi lại OTP
                  </button>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={handleResend} className="flex-1" disabled={loading}>
                Quay lại
              </Button>
              <Button
                className="flex-1"
                style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}
                onClick={verifyOTP}
                disabled={loading || otp.length !== 6}
              >
                {loading && <Loader2 size={15} className="animate-spin mr-1.5" />}
                Xác nhận & Đặt hàng
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
