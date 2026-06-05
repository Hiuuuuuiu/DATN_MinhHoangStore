import { useState, useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";
import {
  LayoutDashboard, Package, Tag, Users, TicketPercent,
  MessageSquare, ShoppingCart, LogOut, Menu, ChevronRight, UserCog, Image, MessageCircle,
} from "lucide-react";
import { useAuthStore } from "@/stores/useAuthStore";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import api from "@/lib/axios";
import NotificationBell from "@/components/NotificationBell";

const navItems = [
  { to: "/admin",          label: "Tổng quan",    icon: LayoutDashboard, end: true },
  { to: "/admin/orders",   label: "Đơn hàng",     icon: ShoppingCart },
  { to: "/admin/products", label: "Sản phẩm",     icon: Package },
  { to: "/admin/brands",   label: "Thương hiệu",  icon: Tag },
  { to: "/admin/banners",  label: "Banner",        icon: Image },
  { to: "/admin/users",    label: "Người dùng",   icon: Users },
  { to: "/admin/coupons",  label: "Mã giảm giá",  icon: TicketPercent },
  { to: "/admin/reviews",  label: "Đánh giá",     icon: MessageSquare },
  { to: "/admin/chat",     label: "Hỗ trợ chat",  icon: MessageCircle },
];

const roleLabel = { admin: "Quản trị viên", nhanvien: "Nhân viên", customer: "Khách hàng" };

function ProfileDialog({ open, onClose, user, onUpdated }) {
  const [tab, setTab] = useState("info"); // "info" | "password"
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ 
    displayName: user?.displayName || "", 
    email: user?.email || "",
    phone: user?.phone || "", 
    bio: user?.bio || "",
    avatarUrl: user?.avatarUrl || "",
  });
  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [uploading, setUploading] = useState(false);
  const [pendingFile, setPendingFile] = useState(null); // File chờ upload
  const [previewUrl, setPreviewUrl] = useState(null); // Preview local

  // Reset form khi mở/đóng modal hoặc user thay đổi
  useEffect(() => {
    if (open && user) {
      setForm({
        displayName: user.displayName || "",
        email: user.email || "",
        phone: user.phone || "",
        bio: user.bio || "",
        avatarUrl: user.avatarUrl || "",
      });
      setPendingFile(null);
      setPreviewUrl(null);
      setPwForm({ currentPassword: "", newPassword: "", confirm: "" });
      setTab("info");
    }
  }, [open, user]);

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      return toast.error("Chỉ chấp nhận file ảnh");
    }
    if (file.size > 5 * 1024 * 1024) {
      return toast.error("Ảnh không được vượt quá 5MB");
    }

    // Tạo preview local
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreviewUrl(e.target.result);
      setPendingFile(file);
    };
    reader.readAsDataURL(file);
  };

  const toBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const handleSaveInfo = async () => {
    setSaving(true);
    try {
      let finalForm = { ...form };

      // Nếu có file chờ upload -> upload lên Cloudinary trước
      if (pendingFile) {
        setUploading(true);
        try {
          const base64 = await toBase64(pendingFile);
          const res = await api.post("/upload", { data: base64, folder: "phone-shop/avatars" });
          // Gửi oldAvatarId để backend xoá avatar cũ trên Cloudinary
          if (user?.avatarId && user.avatarId !== res.data.publicId) {
            finalForm.oldAvatarId = user.avatarId;
          }
          finalForm.avatarUrl = res.data.url;
          finalForm.avatarId  = res.data.publicId;
        } catch (err) {
          toast.error("Lỗi upload ảnh");
          return;
        } finally {
          setUploading(false);
        }
      }

      const res = await api.put("/admin/users/me/profile", finalForm);
      toast.success("Cập nhật thành công!");
      onUpdated(res.data.user);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi cập nhật");
    } finally { setSaving(false); }
  };

  const handleChangePassword = async () => {
    if (pwForm.newPassword !== pwForm.confirm)
      return toast.error("Mật khẩu xác nhận không khớp");
    setSaving(true);
    try {
      await api.put("/admin/users/me/password", {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      toast.success("Đổi mật khẩu thành công!");
      setPwForm({ currentPassword: "", newPassword: "", confirm: "" });
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi đổi mật khẩu");
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent aria-describedby={undefined} className="max-w-md">
        <DialogHeader>
          <DialogTitle>Thông tin cá nhân</DialogTitle>
        </DialogHeader>

        {/* Info bar */}
        <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border border-border/50 mb-2">
          <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold overflow-hidden">
            {previewUrl || form.avatarUrl ? (
              <img src={previewUrl || form.avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              user?.displayName?.[0]?.toUpperCase()
            )}
          </div>
          <div>
            <p className="text-sm font-medium">{user?.displayName}</p>
            <p className="text-xs text-muted-foreground">@{user?.username} · {roleLabel[user?.role] || user?.role}</p>
          </div>
        </div>

        {/* Tab switch */}
        <div className="flex gap-1 border-b mb-4">
          {[["info", "Thông tin"], ["password", "Đổi mật khẩu"]].map(([v, l]) => (
            <button
              key={v}
              onClick={() => setTab(v)}
              className={cn(
                "px-4 py-2 text-sm transition-colors border-b-2 -mb-px cursor-pointer",
                tab === v ? "border-primary text-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >{l}</button>
          ))}
        </div>

        {tab === "info" ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Ảnh đại diện</Label>
              <div className="flex items-center gap-3">
                <div className="size-16 rounded-full bg-muted flex items-center justify-center overflow-hidden border-2 border-border">
                  {previewUrl || form.avatarUrl ? (
                    <img src={previewUrl || form.avatarUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-2xl font-bold text-muted-foreground">
                      {user?.displayName?.[0]?.toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="flex-1">
                  <input
                    type="file"
                    id="avatar"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileSelect}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => document.getElementById("avatar").click()}
                  >
                    Chọn ảnh
                  </Button>
                  <p className="text-xs text-muted-foreground mt-1">JPG, PNG tối đa 5MB</p>
                  {pendingFile && (
                    <p className="text-xs text-primary mt-1">✓ Đã chọn: {pendingFile.name}</p>
                  )}
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Tên hiển thị</Label>
              <Input value={form.displayName} onChange={e => setForm(f => ({ ...f, displayName: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Số điện thoại</Label>
              <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="0901..." />
            </div>
            <div className="space-y-1.5">
              <Label>Bio</Label>
              <textarea
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm resize-none h-20"
                value={form.bio}
                onChange={e => setForm(f => ({ ...f, bio: e.target.value }))}
                placeholder="Một vài dòng về bạn..."
              />
            </div>
            <Button className="w-full" onClick={handleSaveInfo} disabled={saving || uploading}>
              {uploading ? "Đang tải ảnh..." : saving ? "Đang lưu..." : "Lưu thay đổi"}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Mật khẩu hiện tại</Label>
              <Input type="password" value={pwForm.currentPassword} onChange={e => setPwForm(f => ({ ...f, currentPassword: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Mật khẩu mới</Label>
              <Input type="password" value={pwForm.newPassword} onChange={e => setPwForm(f => ({ ...f, newPassword: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Xác nhận mật khẩu mới</Label>
              <Input type="password" value={pwForm.confirm} onChange={e => setPwForm(f => ({ ...f, confirm: e.target.value }))} />
            </div>
            <Button className="w-full" onClick={handleChangePassword} disabled={saving}>
              {saving ? "Đang cập nhật..." : "Đổi mật khẩu"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);

  // Sync sidebar width as CSS variable on :root so portal dialogs can read it
  useEffect(() => {
    document.documentElement.style.setProperty("--sidebar-w", collapsed ? "64px" : "240px");
  }, [collapsed]);
  const [profileOpen, setProfileOpen] = useState(false);
  const { user, signOut, fetchMe } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate("/signin");
  };

  const handleProfileUpdated = async () => {
    await fetchMe(); // refresh user trong store
  };

  return (
    <div className="flex h-screen bg-muted/40 overflow-hidden">
      {/* Sidebar */}
      <aside className={cn(
        "flex flex-col border-r border-border/50 transition-all duration-300 shrink-0",
        "shadow-[2px_0_12px_-4px_rgba(100,70,180,0.08)]",
        collapsed ? "w-16" : "w-60"
      )}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-4 py-4 border-b border-border/50 h-14 overflow-hidden">
          {!collapsed && (
            <span>
              <img src="/Logo.png" alt="" className="h-full w-auto object-cover shrink-0" />
            </span>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="ml-auto p-1.5 rounded-lg hover:bg-muted transition-colors cursor-pointer shrink-0"
          >
            {collapsed ? <ChevronRight className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-150 cursor-pointer",
                  isActive
                    ? "bg-primary text-primary-foreground font-medium shadow-[0_2px_8px_-2px_rgba(100,70,180,0.30)]"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                )
              }
            >
              <Icon className="size-4 shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* User section */}
        <div className="border-t border-border/50 p-3 space-y-1">
          {/* Card thông tin user — bấm vào mở profile */}
          {!collapsed && (
            <button
              onClick={() => setProfileOpen(true)}
              className="flex items-center gap-2 w-full px-2 py-2 rounded-lg hover:bg-muted/70 transition-colors cursor-pointer text-left group"
            >
              <div className="size-7 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold shrink-0">
                {user?.displayName?.[0]?.toUpperCase()}
              </div>
              <div className="overflow-hidden flex-1">
                <p className="text-xs font-medium truncate">{user?.displayName}</p>
                <p className="text-xs text-muted-foreground">
                  @{user?.username} · <span className="capitalize">{roleLabel[user?.role] || user?.role}</span>
                </p>
              </div>
              <UserCog className="size-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </button>
          )}
          {collapsed && (
            <button
              onClick={() => setProfileOpen(true)}
              className="flex justify-center w-full p-2 rounded-lg hover:bg-muted/70 transition-colors cursor-pointer"
              title="Chỉnh sửa hồ sơ"
            >
              <div className="size-7 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">
                {user?.displayName?.[0]?.toUpperCase()}
              </div>
            </button>
          )}

          {/* Notification Bell */}
          <div className={cn("flex px-1 py-1", collapsed && "justify-center")}>
            <NotificationBell isAdmin />
          </div>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className={cn(
              "flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm text-muted-foreground",
              "hover:bg-destructive/10 hover:text-destructive transition-colors duration-150 cursor-pointer",
              collapsed && "justify-center"
            )}
          >
            <LogOut className="size-4 shrink-0" />
            {!collapsed && <span>Đăng xuất</span>}
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <main className="flex-1 bg-background overflow-y-auto px-6 py-8">
          <Outlet />
        </main>
      </div>

      {/* Profile Dialog */}
      <ProfileDialog
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        user={user}
        onUpdated={handleProfileUpdated}
      />
    </div>
  );
}