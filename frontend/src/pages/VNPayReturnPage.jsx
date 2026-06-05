import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router";
import { CheckCircle2, XCircle, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import api from "@/lib/axios";

const USER_CANCEL_CODES = ["24"];

export default function VNPayReturnPage() {
  const navigate = useNavigate();
  const [status,  setStatus]  = useState("loading");
  const [message, setMessage] = useState("");
  const calledRef = useRef(false); // chặn React StrictMode double-invoke

  useEffect(() => {
    if (calledRef.current) return;
    calledRef.current = true;

    const verify = async () => {
      try {
        // Dùng window.location.search để lấy raw query string gốc từ VNPay redirect
        // KHÔNG dùng searchParams.toString() vì React Router sẽ decode rồi re-encode
        // làm thay đổi encoding (ví dụ dấu cách thành "+" thay vì "%20") → sai chữ ký
        const rawSearch = window.location.search;

        console.log("[VNPayReturnPage] rawSearch:", rawSearch);

        const { data } = await api.post("/vnpay/return", { rawSearch }, { withCredentials: true });

        if (data.success) {
          setStatus("success");
          setMessage("Thanh toán thành công! Đơn hàng của bạn đã được xác nhận.");
        } else {
          const isCancel = USER_CANCEL_CODES.includes(data.code);
          setStatus(isCancel ? "cancelled" : "failed");
          setMessage(
            isCancel
              ? "Bạn đã huỷ giao dịch. Đơn hàng chưa được thanh toán."
              : (data.message || "Thanh toán không thành công. Vui lòng thử lại.")
          );
        }
      } catch {
        setStatus("failed");
        setMessage("Không thể xác minh kết quả thanh toán.");
      }
    };

    verify();
  }, []);

  return (
    <div className="min-h-screen bg-[#f5f5f7] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-10 max-w-sm w-full text-center space-y-6">
        {status === "loading" && (
          <>
            <Loader2 size={48} className="animate-spin text-violet-500 mx-auto" />
            <p className="text-slate-600 font-semibold">Đang xác minh thanh toán...</p>
          </>
        )}
        {status === "success" && (
          <>
            <CheckCircle2 size={56} className="text-green-500 mx-auto" />
            <div>
              <h2 className="text-xl font-black text-slate-800">Thanh toán thành công!</h2>
              <p className="text-sm text-slate-500 mt-1">{message}</p>
            </div>
            <div className="space-y-2">
              <Button className="w-full" style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }} onClick={() => navigate("/orders")}>
                Xem đơn hàng
              </Button>
              <Button variant="outline" className="w-full" onClick={() => navigate("/")}>
                Tiếp tục mua sắm
              </Button>
            </div>
          </>
        )}
        {status === "cancelled" && (
          <>
            <AlertCircle size={56} className="text-amber-400 mx-auto" />
            <div>
              <h2 className="text-xl font-black text-slate-800">Đã huỷ giao dịch</h2>
              <p className="text-sm text-slate-500 mt-1">{message}</p>
              <p className="text-xs text-slate-400 mt-2">Giỏ hàng của bạn vẫn còn nguyên. Bạn có thể đặt lại bất cứ lúc nào.</p>
            </div>
            <div className="space-y-2">
              <Button className="w-full" style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }} onClick={() => navigate("/checkout")}>
                Quay lại thanh toán
              </Button>
              <Button variant="outline" className="w-full" onClick={() => navigate("/")}>
                Về trang chủ
              </Button>
            </div>
          </>
        )}
        {status === "failed" && (
          <>
            <XCircle size={56} className="text-red-400 mx-auto" />
            <div>
              <h2 className="text-xl font-black text-slate-800">Thanh toán thất bại</h2>
              <p className="text-sm text-slate-500 mt-1">{message}</p>
            </div>
            <div className="space-y-2">
              <Button className="w-full" onClick={() => navigate("/checkout")}>Thử lại</Button>
              <Button variant="outline" className="w-full" onClick={() => navigate("/")}>Về trang chủ</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}