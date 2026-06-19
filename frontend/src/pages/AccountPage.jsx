import { useState, useEffect } from "react";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { useNavigate } from "react-router";
import {
  User, MapPin, Plus, Pencil, Trash2, Star, Check, X,
} from "lucide-react";
import { toast } from "sonner";

import Navbar from "@/components/home/Navbar";
import SearchModal from "@/components/home/SearchModal";
import CartModal from "@/components/home/CartModal";
import GuestCartDrawer from "@/components/home/GuestCartDrawer";
import { AddressForm } from "@/components/address/AddressForm";
import { ChangeEmailModal } from "@/components/auth/ChangeEmailModal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { useAuthStore } from "@/stores/useAuthStore";
import { useCartStore } from "@/stores/useCartStore";
import { authService } from "@/services/authService";
import { addressService } from "@/services/addressService";
import { orderService } from "@/services/orderService";
import api from "@/lib/axios";

// ── Helpers ───────────────────────────────────────────────────────────────────
const formatPrice = (n) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n ?? 0);

const formatDateInput = (d) => {
  if (!d) return "";
  return new Date(d).toISOString().split("T")[0];
};

const formatDateDisplay = (d) =>
  d ? new Date(d).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—";

// ── AddressCard ───────────────────────────────────────────────────────────────
function AddressCard({ addr, onEdit, onDelete, onSetDefault }) {
  return (
    <div
      className="relative rounded-xl p-4 border transition-all"
      style={{
        borderColor: addr.isDefault ? "#7c3aed" : "#e2e8f0",
        background:  addr.isDefault ? "rgba(124,58,237,0.03)" : "#fff",
      }}
    >
      {addr.isDefault && (
        <Badge
          className="absolute top-3 right-3 text-xs gap-1 py-0.5"
          style={{ background: "#7c3aed", color: "#fff" }}
        >
          <Star size={10} /> Mặc định
        </Badge>
      )}
      <p className="font-bold text-slate-800 text-base pr-24">
        {addr.fullName}{" "}
        <span className="text-slate-400 font-normal">— {addr.phone}</span>
      </p>
      <p className="text-sm text-slate-500 mt-1 leading-relaxed">
        {addr.detail}, {addr.ward}, {addr.district}, {addr.province}, Việt Nam
      </p>
      <div className="flex gap-2 mt-3">
        {!addr.isDefault && (
          <button
            onClick={() => onSetDefault(addr._id)}
            className="text-sm font-semibold px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:border-violet-400 hover:text-violet-700 transition-colors cursor-pointer"
          >
            Đặt mặc định
          </button>
        )}
        <button
          onClick={() => onEdit(addr)}
          className="text-sm font-semibold px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:border-slate-400 transition-colors flex items-center gap-1 cursor-pointer"
        >
          <Pencil size={11} /> Sửa
        </button>
        <button
          onClick={() => onDelete(addr._id)}
          className="text-sm font-semibold px-3 py-1.5 rounded-lg border border-red-100 text-red-500 hover:border-red-300 hover:bg-red-50 transition-colors flex items-center gap-1 cursor-pointer"
        >
          <Trash2 size={11} /> Xóa
        </button>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function AccountPage() {
  const navigate = useNavigate();
  const { accessToken, user, refresh, fetchMe } = useAuthStore();
  const { cartOpen, openCart, closeCart } = useCartStore();
  const isLoggedIn = !!accessToken;

  const [initializing, setInitializing] = useState(true);
  const [searchOpen,   setSearchOpen]   = useState(false);
  const [orderCount,   setOrderCount]   = useState(0);
  const [totalSpent,   setTotalSpent]   = useState(0);

  // Edit profile
  const [editing, setEditing] = useState(false);
  const [saving,  setSaving]  = useState(false);
  const [form,    setForm]    = useState({ displayName: "", phone: "", birthday: "" });

  // Addresses
  const [addresses,   setAddresses]   = useState([]);
  const [addrLoading, setAddrLoading] = useState(true);
  const [addrSaving,  setAddrSaving]  = useState(false);
  const [dialog,      setDialog]      = useState(null);

  // Đổi email
  const [changeEmailOpen, setChangeEmailOpen] = useState(false);

  // ── Init ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      if (!accessToken) { try { await refresh(); } catch (_) {} }
      if (accessToken && !user) await fetchMe();
      setInitializing(false);
    };
    init();
  }, []);

  useEffect(() => {
    if (!initializing && !accessToken) navigate("/signin");
  }, [initializing, accessToken]);

  useEffect(() => {
    if (user) {
      setForm({
        displayName: user.displayName || "",
        phone:       user.phone       || "",
        birthday:    formatDateInput(user.birthday),
      });
    }
  }, [user]);

  // Order stats
  useEffect(() => {
    if (!accessToken) return;
    orderService.getMy({ limit: 200 })
      .then((data) => {
        const orders = data.orders || data || [];
        setOrderCount(orders.length);
        const spent = orders
          .filter(o => o.status !== "cancelled")
          .reduce((sum, o) => sum + (o.finalAmount ?? o.totalAmount ?? o.total ?? 0), 0);
        setTotalSpent(spent);
      })
      .catch(() => {});
  }, [accessToken]);

  const fetchAddresses = async () => {
    try {
      const res = await addressService.getAll();
      setAddresses(res.addresses || []);
    } catch {
      toast.error("Không thể tải danh sách địa chỉ");
    } finally {
      setAddrLoading(false);
    }
  };

  useEffect(() => {
    if (accessToken) fetchAddresses();
  }, [accessToken]);

  // ── Address CRUD ──────────────────────────────────────────────────────────
  const handleCreateAddr = async (data) => {
    setAddrSaving(true);
    try {
      await addressService.create(data);
      toast.success("Thêm địa chỉ thành công!");
      setDialog(null);
      fetchAddresses();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi thêm địa chỉ");
    } finally { setAddrSaving(false); }
  };

  const handleUpdateAddr = async (data) => {
    setAddrSaving(true);
    try {
      await addressService.update(dialog.address._id, data);
      toast.success("Cập nhật địa chỉ thành công!");
      setDialog(null);
      fetchAddresses();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi cập nhật");
    } finally { setAddrSaving(false); }
  };

  const handleDeleteAddr = (id) => {
    setDeleteConfirm({ open: true, id });
  };

  const handleConfirmDeleteAddr = async () => {
    try {
      await addressService.delete(deleteConfirm.id);
      toast.success("Đã xoá địa chỉ");
      fetchAddresses();
    } catch {
      toast.error("Không thể xoá địa chỉ");
    } finally {
      setDeleteConfirm({ open: false, id: null });
    }
  };

  const handleSetDefault = async (id) => {
    try {
      await addressService.setDefault(id);
      toast.success("Đã đặt làm địa chỉ mặc định");
      fetchAddresses();
    } catch {
      toast.error("Lỗi cập nhật");
    }
  };

  // ── Save profile ──────────────────────────────────────────────────────────
  const handleSaveProfile = async () => {
    if (!form.displayName.trim()) { toast.error("Họ tên không được để trống"); return; }
    setSaving(true);
    try {
      const updated = await authService.updateMe({
        displayName: form.displayName.trim(),
        phone:       form.phone.trim() || undefined,
        birthday:    form.birthday || undefined,
      });
      useAuthStore.setState({ user: updated });
      toast.success("Cập nhật thông tin thành công!");
      setEditing(false);
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi cập nhật thông tin");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    if (user) {
      setForm({ displayName: user.displayName || "", phone: user.phone || "", birthday: formatDateInput(user.birthday) });
    }
    setEditing(false);
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  const defaultAddr = addresses.find(a => a.isDefault);
  const defaultAddrLabel = defaultAddr
    ? `${defaultAddr.detail}, ${defaultAddr.ward}, ${defaultAddr.district}, ${defaultAddr.province}`
    : "—";

  if (initializing) {
    return (
      <div className="min-h-screen bg-[#f5f5f7] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  const displayName = user?.displayName || user?.username || "Khách hàng";

  return (
    <div className="min-h-screen" style={{ background: "#f5f5f7" }}>
      <Navbar
        initializing={initializing}
        heroBannerHeight={null}
        fixedTop
        onSearchOpen={() => setSearchOpen(true)}
        onCartOpen={openCart}
      />
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      {isLoggedIn
        ? <CartModal open={cartOpen} onClose={closeCart} />
        : <GuestCartDrawer open={cartOpen} onClose={closeCart} />
      }

      <div style={{ paddingTop: 136 }} className="pb-16">
        <div className="w-[80%] mx-auto space-y-5">

          {/* ── Header strip ──────────────────────────────────────────────────── */}
          <div
            className="rounded-2xl px-6 py-5 flex flex-col sm:flex-row sm:items-center gap-4"
            style={{
              background: "linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)",
              boxShadow:  "0 8px 32px rgba(124,58,237,0.20)",
            }}
          >
            {user?.avatarUrl ? (
              <img src={user.avatarUrl} alt={displayName} className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
            ) : (
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center text-lg font-black text-white flex-shrink-0"
                style={{ background: "rgba(255,255,255,0.20)" }}
              >
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-white font-black text-xl leading-tight truncate">{displayName}</p>
              <p className="text-white/60 text-base mt-0.5 truncate">{user?.email || ""}</p>
              {user?.authProvider && user.authProvider !== "local" && (
                <span className="inline-flex items-center gap-1 text-xs bg-white/20 text-white/80 px-2 py-0.5 rounded-full mt-1">
                  {user.authProvider === "google" ? "🔗 Google" : "📱 Điện thoại"}
                </span>
              )}
            </div>
            <div className="flex items-center gap-6 flex-shrink-0">
              <div className="text-center">
                <p className="text-white font-black text-2xl leading-none">{orderCount}</p>
                <p className="text-white/55 text-sm mt-1">Đơn hàng</p>
              </div>
              <div className="w-px h-8 bg-white/15" />
              <div className="text-center">
                <p className="text-white font-black text-xl leading-none whitespace-nowrap">{formatPrice(totalSpent)}</p>
                <p className="text-white/55 text-sm mt-1">Đã chi tiêu</p>
              </div>
            </div>
          </div>

          {/* ── Grid 2 cột ───────────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">

            {/* Thông tin cá nhân */}
            <div className="bg-white rounded-2xl px-6 py-5" style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.08)" }}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-black text-slate-800 text-base flex items-center gap-2">
                  <User size={14} className="text-violet-500" />
                  Thông tin cá nhân
                </h2>
                {!editing ? (
                  <button
                    onClick={() => setEditing(true)}
                    className="text-sm font-semibold px-3 py-1.5 rounded-lg border-2 border-[#7c3aed] bg-[#7c3aed] text-white hover:bg-transparent hover:text-[#7c3aed] transition-all duration-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil size={11} /> Chỉnh sửa
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={handleSaveProfile}
                      disabled={saving}
                      className="text-sm font-semibold px-3 py-1.5 rounded-lg border-2 border-green-500 bg-green-500 text-white hover:bg-transparent hover:text-green-600 transition-all duration-200 flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                    >
                      <Check size={11} /> {saving ? "Đang lưu..." : "Lưu"}
                    </button>
                    <button
                      onClick={handleCancelEdit}
                      className="text-sm font-semibold text-slate-400 hover:text-slate-600 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <X size={11} /> Hủy
                    </button>
                  </div>
                )}
              </div>

              <div className="divide-y divide-slate-50">
                {/* Họ tên */}
                <InfoRow label="Họ và tên">
                  {editing
                    ? <Input value={form.displayName} onChange={e => setForm({ ...form, displayName: e.target.value })} className="h-9 text-base flex-1" placeholder="Nhập họ và tên" />
                    : <span className="text-base font-semibold text-slate-700">{user?.displayName || "—"}</span>
                  }
                </InfoRow>

                {/* Username — hiển thị thẳng, không cần ẩn */}
                <InfoRow label="Tên đăng nhập">
                  <span className="text-base font-medium py-1 rounded-lg">
                    {user?.username || "—"}
                  </span>
                </InfoRow>

                {/* Số điện thoại */}
                <InfoRow label="Số điện thoại" alignTop={false}>
                  <div className="flex items-center gap-2">
                    {editing ? (
                      <input
                        type="tel"
                        value={form.phone}
                        onChange={e => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                        placeholder="0912 345 678"
                        className="h-9 text-base flex-1 rounded-lg border border-slate-200 px-3 focus:outline-none focus:ring-2 focus:ring-violet-300"
                      />
                    ) : (
                      <span className="text-base font-semibold text-slate-700">
                        {user?.phone || "Chưa có"}
                      </span>
                    )}
                  </div>
                </InfoRow>

                {/* Email */}
                <InfoRow label="Email">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="text-base font-semibold text-slate-700 truncate">{user?.email || "—"}</span>
                    {/* Chỉ tài khoản local mới được đổi email */}
                    {user?.authProvider !== "google" && (
                      <button
                        onClick={() => setChangeEmailOpen(true)}
                        className="shrink-0 text-xs font-semibold border-2 border-[#7c3aed] bg-[#7c3aed] text-white hover:bg-transparent hover:text-[#7c3aed] px-2 py-0.5 rounded-md transition-all duration-200 cursor-pointer"
                      >
                        Đổi email
                      </button>
                    )}
                  </div>
                </InfoRow>

                {/* Ngày sinh */}
                <InfoRow label="Ngày sinh">
                  {editing
                    ? <Input type="date" value={form.birthday} onChange={e => setForm({ ...form, birthday: e.target.value })} className="h-9 text-base flex-1" />
                    : <span className="text-base font-semibold text-slate-700">{user?.birthday ? formatDateDisplay(user.birthday) : "—"}</span>
                  }
                </InfoRow>

                {/* Địa chỉ mặc định */}
                <InfoRow label="Địa chỉ mặc định" alignTop>
                  <span className="text-base font-semibold text-slate-700 leading-relaxed">
                    {addrLoading ? "Đang tải..." : defaultAddrLabel}
                  </span>
                </InfoRow>
              </div>
            </div>

            {/* Sổ địa chỉ */}
            <div className="bg-white rounded-2xl px-6 py-5" style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.08)" }}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-black text-slate-800 text-base flex items-center gap-2">
                  <MapPin size={14} className="text-violet-500" />
                  Sổ địa chỉ
                </h2>
                <button
                  onClick={() => setDialog({ mode: "create" })}
                  className="text-sm font-semibold px-3 py-1.5 rounded-lg border-2 border-[#7c3aed] bg-[#7c3aed] text-white hover:bg-transparent hover:text-[#7c3aed] transition-all duration-200 flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={11} /> Thêm địa chỉ
                </button>
              </div>

              {addrLoading && (
                <div className="space-y-3">{[1, 2].map(i => <div key={i} className="h-20 rounded-xl bg-slate-100 animate-pulse" />)}</div>
              )}
              {!addrLoading && addresses.length === 0 && (
                <div className="text-center py-12">
                  <MapPin size={28} className="mx-auto mb-2 text-slate-200" />
                  <p className="text-sm text-slate-400">Bạn chưa có địa chỉ nào.</p>
                  <button
                    onClick={() => setDialog({ mode: "create" })}
                    className="mt-2 text-sm font-semibold text-violet-600 hover:text-violet-800 transition-colors cursor-pointer"
                  >
                    + Thêm địa chỉ đầu tiên
                  </button>
                </div>
              )}
              {!addrLoading && addresses.length > 0 && (
                <div className="space-y-3 overflow-y-auto" style={{ maxHeight: 360 }}>
                  {addresses.map(addr => (
                    <AddressCard
                      key={addr._id}
                      addr={addr}
                      onEdit={a => setDialog({ mode: "edit", address: a })}
                      onDelete={handleDeleteAddr}
                      onSetDefault={handleSetDefault}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Change Email Modal */}
      <ChangeEmailModal
        open={changeEmailOpen}
        onClose={() => setChangeEmailOpen(false)}
        currentEmail={user?.email || ""}
        onSuccess={(updatedUser) => {
          useAuthStore.setState({ user: updatedUser });
          setChangeEmailOpen(false);
        }}
      />

      {/* Address Dialog */}
      <Dialog open={!!dialog} onOpenChange={() => setDialog(null)}>
        <DialogContent className="max-w-lg" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{dialog?.mode === "create" ? "Thêm địa chỉ mới" : "Cập nhật địa chỉ"}</DialogTitle>
          </DialogHeader>
          {dialog && (
            <AddressForm
              key={dialog.address?._id || "create"}
              defaultValues={dialog.address}
              onSubmit={dialog.mode === "create" ? handleCreateAddr : handleUpdateAddr}
              onCancel={() => setDialog(null)}
              loading={addrSaving}
              user={user}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmModal
        open={deleteConfirm.open}
        onClose={() => setDeleteConfirm({ open: false, id: null })}
        onConfirm={handleConfirmDeleteAddr}
        title="Xoá địa chỉ"
        description="Địa chỉ này sẽ bị xoá vĩnh viễn. Bạn có chắc chắn không?"
        variant="danger"
        confirmLabel="Xoá"
      />
    </div>
  );
}

function InfoRow({ label, children, alignTop = false }) {
  return (
    <div className={`flex items-${alignTop ? "start" : "center"} gap-3 py-3`}>
      <span className="text-sm text-slate-400 w-36 flex-shrink-0 mt-0.5">{label}</span>
      {children}
    </div>
  );
}