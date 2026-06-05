import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Label } from "../ui/label";
import { useAuthStore } from "@/stores/useAuthStore";
import { useNavigate, useLocation } from "react-router";
import { auth } from "@/lib/firebase";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const signInSchema = z.object({
  username: z.string().min(3, "Tên đăng nhập phải có ít nhất 3 ký tự"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
});

// ── UsernameModal — chọn username lần đầu (Google) ────────────────────────────
function UsernameModal({ onConfirm, loading }) {
  const [username, setUsername] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-2xl p-8 w-full max-w-sm shadow-2xl space-y-5">
        <div className="text-center">
          <div className="w-14 h-14 bg-violet-100 rounded-full flex items-center justify-center mx-auto mb-3">
            <span className="text-2xl">✨</span>
          </div>
          <h2 className="text-xl font-black text-slate-800">Chọn tên đăng nhập</h2>
          <p className="text-sm text-slate-500 mt-1">
            Đây là lần đầu bạn đăng nhập bằng Google. Hãy chọn username!
          </p>
        </div>
        <div className="space-y-2">
          <Label>Username</Label>
          <Input
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
            placeholder="vd: nguyenvan_a"
            autoFocus
          />
          <p className="text-xs text-slate-400">Chỉ dùng chữ thường, số và dấu gạch dưới</p>
        </div>
        <Button
          className="w-full"
          disabled={username.length < 3 || loading}
          onClick={() => onConfirm(username)}
        >
          {loading ? <><Loader2 size={16} className="animate-spin mr-2" />Đang xử lý...</> : "Xác nhận"}
        </Button>
      </div>
    </div>
  );
}

// ── Main SigninForm ────────────────────────────────────────────────────────────
export function SigninForm({ className, ...props }) {
  const { signIn, googleSignIn } = useAuthStore();
  const navigate  = useNavigate();
  const location  = useLocation();

  const params     = new URLSearchParams(location.search);
  const redirectTo = params.get("redirect") || null;

  const [googleLoading,   setGoogleLoading]   = useState(false);
  const [showUsername,    setShowUsername]     = useState(false);
  const [pendingGoogle,   setPendingGoogle]    = useState(null);
  const [usernameLoading, setUsernameLoading]  = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(signInSchema) });

  const afterLogin = () => {
    const { user } = useAuthStore.getState();
    if (user && ["admin", "nhanvien"].includes(user.role)) {
      navigate("/admin");
    } else if (redirectTo) {
      navigate(decodeURIComponent(redirectTo));
    } else {
      navigate("/");
    }
  };

  const onSubmit = async (data) => {
    const success = await signIn(data.username, data.password);
    if (success) afterLogin();
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result   = await signInWithPopup(auth, provider);
      const gUser    = result.user;
      const res      = await googleSignIn(gUser.uid, gUser.email, gUser.displayName, gUser.photoURL);
      if (res.needUsername) {
        setPendingGoogle({
          googleId: gUser.uid, email: gUser.email,
          displayName: gUser.displayName, avatarUrl: gUser.photoURL,
        });
        setShowUsername(true);
      } else if (res.success) {
        afterLogin();
      }
    } catch (err) {
      if (err.code !== "auth/popup-closed-by-user") {
        toast.error("Đăng nhập Google thất bại");
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleUsernameConfirm = async (username) => {
    if (!pendingGoogle) return;
    setUsernameLoading(true);
    const res = await googleSignIn(
      pendingGoogle.googleId, pendingGoogle.email,
      pendingGoogle.displayName, pendingGoogle.avatarUrl, username
    );
    setUsernameLoading(false);
    if (res.success) {
      setShowUsername(false);
      afterLogin();
    } else {
      toast.error("Username đã tồn tại, thử tên khác!");
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      {showUsername && (
        <UsernameModal onConfirm={handleUsernameConfirm} loading={usernameLoading} />
      )}

      <Card className="overflow-hidden p-0 border-border">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form className="p-6 md:p-8" onSubmit={handleSubmit(onSubmit)}>
            <div className="flex flex-col gap-5">
              {/* Header */}
              <div className="flex flex-col items-center text-center gap-2">
                <a href="/" className="mx-auto block w-fit text-center">
                  <img src="/logo.svg" alt="logo" />
                </a>
                <h1 className="text-2xl font-bold">Chào mừng quay lại</h1>
                <p className="text-muted-foreground text-balance">Đăng nhập vào tài khoản của bạn</p>
                {redirectTo && (
                  <p className="text-sm text-violet-600 bg-violet-50 rounded-lg px-3 py-2 w-full">
                    Đăng nhập để tiếp tục thanh toán
                  </p>
                )}
              </div>

              {/* Google */}
              <Button
                type="button"
                variant="outline"
                className="w-full flex items-center gap-2"
                onClick={handleGoogleLogin}
                disabled={googleLoading}
              >
                {googleLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <svg width="18" height="18" viewBox="0 0 48 48">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                  </svg>
                )}
                Đăng nhập bằng Google
              </Button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-muted-foreground">Hoặc đăng nhập bằng tài khoản</span>
                </div>
              </div>

              {/* Username */}
              <div className="flex flex-col gap-3">
                <Label htmlFor="username">Tên đăng nhập</Label>
                <Input type="text" id="username" placeholder="username..." {...register("username")} />
                {errors.username && <p className="text-destructive text-sm">{errors.username.message}</p>}
              </div>

              {/* Password */}
              <div className="flex flex-col gap-3">
                <Label htmlFor="password">Mật khẩu</Label>
                <Input type="password" id="password" {...register("password")} />
                {errors.password && <p className="text-destructive text-sm">{errors.password.message}</p>}
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 size={16} className="animate-spin mr-2" /> : null}
                Đăng nhập
              </Button>

              <div className="text-center text-sm">
                Chưa có tài khoản?{" "}
                <a
                  href={redirectTo ? `/signup?redirect=${encodeURIComponent(redirectTo)}` : "/signup"}
                  className="underline underline-offset-4"
                >
                  Đăng ký
                </a>
              </div>
            </div>
          </form>
          <div className="bg-muted relative hidden md:block">
            <img src="/placeholder.png" alt="Image" className="absolute top-1/2 -translate-y-1/2 object-cover" />
          </div>
        </CardContent>
      </Card>
      <div className="text-xs text-balance px-6 text-center text-muted-foreground">
        Bằng cách tiếp tục, bạn đồng ý với{" "}
        <a href="#" className="underline underline-offset-4">Điều khoản dịch vụ</a> và{" "}
        <a href="#" className="underline underline-offset-4">Chính sách bảo mật</a> của chúng tôi.
      </div>
    </div>
  );
}
