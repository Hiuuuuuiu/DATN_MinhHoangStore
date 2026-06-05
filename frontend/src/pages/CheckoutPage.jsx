import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import {
  MapPin, Plus, Truck, CreditCard, ShieldCheck,
  ArrowLeft, Loader2, User,
} from "lucide-react";
import { toast } from "sonner";

import Navbar from "@/components/home/Navbar";
import SearchModal from "@/components/home/SearchModal";
import CartModal from "@/components/home/CartModal";
import GuestCartDrawer from "@/components/home/GuestCartDrawer";
import { AddressForm } from "@/components/address/AddressForm";
import { EmailVerifyModal } from "@/components/auth/EmailVerifyModal";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { useAuthStore } from "@/stores/useAuthStore";
import { useCartStore } from "@/stores/useCartStore";
import { addressService } from "@/services/addressService";
import { cartService } from "@/services/cartService";
import { orderService } from "@/services/orderService";
import api from "@/lib/axios";
import { formatPrice } from "@/lib/priceUtils";

// ── Constants ─────────────────────────────────────────────────────────────────
const STORE_PROVINCE_ID  = 31;
const SHIP_FEE_SAME_CITY = 0;
const SHIP_FEE_OTHER     = 30000;

const PAYMENT_METHODS = [
  { id: "cod",     label: "Thanh toán khi nhận hàng", sub: "Trả tiền mặt khi giao hàng tận nơi", icon: "💵" },
  { id: "zalopay", label: "ZaloPay",                  sub: "Ví điện tử ZaloPay",                  logo: "zalopay.png", disabled: true },
  { id: "vnpay",   label: "VNPay",                    sub: "Thẻ ATM / Visa / QR Code",            logo: "vnpay.jpg" },
];

const fmt = formatPrice;

const isSameCity = (addr) => {
  if (!addr) return false;
  if (addr.provinceId !== undefined && addr.provinceId !== null) {
    return Number(addr.provinceId) === STORE_PROVINCE_ID;
  }
  const norm = (addr.province || "").toLowerCase().replace(/\s+/g, " ").trim();
  return norm.includes("hải phòng") || norm.includes("hai phong");
};

// ── ZaloPay mock UI ───────────────────────────────────────────────────────────
function ZaloPayMockModal({ onClose }) {
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm p-0 overflow-hidden" aria-describedby={undefined}>
        <div className="px-6 py-4 text-white text-center" style={{ background: "linear-gradient(135deg,#0068FF,#00C6FF)" }}>
          <div className="text-2xl font-black">ZaloPay</div>
        </div>
        <div className="p-6 space-y-4 text-center">
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3 text-sm text-yellow-700">
            ⚠️ ZaloPay hiện chưa khả dụng. Vui lòng chọn VNPay hoặc COD.
          </div>
          <Button variant="outline" className="w-full" onClick={onClose}>Đóng</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
/**
 * Tài khoản local (không phải Google) cần xác thực email trước mỗi lần đặt hàng.
 * Tài khoản Google đã xác thực sẵn qua OAuth → bỏ qua bước này.
 */
const needsEmailVerification = (user) => user?.authProvider !== "google";

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function CheckoutPage() {
  const navigate = useNavigate();
  const { accessToken, user, refresh, fetchMe } = useAuthStore();
  const { cartOpen, openCart, closeCart } = useCartStore();
  const isLoggedIn = !!accessToken;

  const [initializing,      setInitializing]      = useState(true);
  const [searchOpen,        setSearchOpen]         = useState(false);
  const [cartItems,         setCartItems]          = useState([]);
  const [cartLoading,       setCartLoading]        = useState(true);
  const [addresses,         setAddresses]          = useState([]);
  const [addrLoading,       setAddrLoading]        = useState(true);
  const [selectedAddressId, setSelectedAddressId]  = useState(null);
  const [addrDialog,        setAddrDialog]         = useState(null);
  const [addrSaving,        setAddrSaving]         = useState(false);
  const [showAllAddr,       setShowAllAddr]         = useState(false);
  const [shippingFee,       setShippingFee]         = useState(0);
  const [paymentMethod,     setPaymentMethod]       = useState("cod");
  const [note,              setNote]                = useState("");
  const [placing,           setPlacing]             = useState(false);
  const [showZaloMock,      setShowZaloMock]         = useState(false);

  // Email OTP flow khi đặt hàng (chỉ cho tài khoản local)
  const [showEmailVerify,   setShowEmailVerify]    = useState(false);
  const [pendingOrder,      setPendingOrder]       = useState(null); // {addr, method}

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
    if (!accessToken) return;
    cartService.get()
      .then(d => setCartItems(d.items || []))
      .catch(() => toast.error("Không thể tải giỏ hàng"))
      .finally(() => setCartLoading(false));
  }, [accessToken]);

  useEffect(() => {
    if (!cartLoading && cartItems.length === 0 && !initializing) {
      toast.error("Giỏ hàng trống!");
      navigate("/");
    }
  }, [cartLoading, cartItems, initializing]);

  const fetchAddresses = async () => {
    try {
      const res  = await addressService.getAll();
      const list = res.addresses || [];
      setAddresses(list);
      const def  = list.find(a => a.isDefault) || list[0];
      if (def && !selectedAddressId) setSelectedAddressId(def._id);
    } catch {
      toast.error("Không thể tải danh sách địa chỉ");
    } finally {
      setAddrLoading(false);
    }
  };

  useEffect(() => { if (accessToken) fetchAddresses(); }, [accessToken]);

  useEffect(() => {
    const addr = addresses.find(a => a._id === selectedAddressId);
    if (!addr) { setShippingFee(0); return; }
    setShippingFee(isSameCity(addr) ? SHIP_FEE_SAME_CITY : SHIP_FEE_OTHER);
  }, [selectedAddressId, addresses]);

  // ── Totals ────────────────────────────────────────────────────────────────
  const subtotal = cartItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const total    = subtotal + shippingFee;

  // ── Address CRUD ──────────────────────────────────────────────────────────
  const handleCreateAddr = async (data) => {
    setAddrSaving(true);
    try {
      const res = await addressService.create(data);
      toast.success("Thêm địa chỉ thành công!");
      setAddrDialog(null);
      await fetchAddresses();
      setSelectedAddressId(res.address._id);
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi thêm địa chỉ");
    } finally { setAddrSaving(false); }
  };

  const handleUpdateAddr = async (data) => {
    setAddrSaving(true);
    try {
      await addressService.update(addrDialog.address._id, data);
      toast.success("Cập nhật địa chỉ thành công!");
      setAddrDialog(null);
      fetchAddresses();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi cập nhật");
    } finally { setAddrSaving(false); }
  };

  // ── Place Order ───────────────────────────────────────────────────────────
  const buildOrderData = (addr, method, freshItems) => {
    const itemsToUse = freshItems || cartItems;
    return {
      items: itemsToUse.map(i => {
        // Cart trả về variantLabel "Titan Đen / 256GB", tách ra color/storage
        const parts   = (i.variantLabel || "").split(" / ");
        const color   = i.color   || parts[0] || "";
        const storage = i.storage || parts[1] || "";

        return {
          product:     i.product?._id || i.product || i.productId, // cart dùng productId
          variantId:   i.variantId,
          quantity:    i.quantity,
          name:        i.name        || i.product?.name      || "",
          thumbnail:   i.thumbnail   || i.product?.thumbnail || "",
          color,
          storage,
          price:       i.price,
          strikePrice: i.strikePrice || undefined,
        };
      }),
      shippingAddress: {
        fullName: addr.fullName || user?.displayName || "",
        phone:    addr.phone    || user?.phone       || "",
        province: addr.province,
        district: addr.district,
        ward:     addr.ward,
        detail:   addr.detail,
      },
      shippingFee,
      shippingProvider:  isSameCity(addr) ? "Nội thành Hải Phòng" : "Toàn quốc",
      estimatedDelivery: isSameCity(addr) ? "1-2 ngày" : "2-5 ngày",
      paymentMethod:     method,
      note:              note.trim() || undefined,
    };
  };

  const handlePlaceOrder = async () => {
    const addr = addresses.find(a => a._id === selectedAddressId);
    if (!addr) { toast.error("Vui lòng chọn địa chỉ giao hàng"); return; }

    if (paymentMethod === "zalopay") { setShowZaloMock(true); return; }

    // ── Re-fetch cart để kiểm tra stock realtime trước khi đặt ─────────────
    setPlacing(true);
    let freshItems;
    try {
      const freshCart = await cartService.get();
      freshItems = freshCart.items || [];
      setCartItems(freshItems); // cập nhật UI ngay
    } catch {
      toast.error("Không thể kiểm tra giỏ hàng. Vui lòng thử lại.");
      setPlacing(false);
      return;
    }

    const outOfStock = freshItems.filter(i => i.maxStock === 0);
    if (outOfStock.length > 0) {
      const names = outOfStock.map(i => i.name).join(", ");
      toast.error(`Sản phẩm vừa hết hàng: ${names}. Vui lòng xóa khỏi giỏ hàng.`, { duration: 5000 });
      setPlacing(false);
      return;
    }

    setPlacing(false); // reset trước khi vào flow email/vnpay (chúng sẽ set lại)

    // Tài khoản local cần xác thực Gmail trước khi đặt hàng
    if (needsEmailVerification(user)) {
      setPendingOrder({ addr, method: paymentMethod, freshItems });
      setShowEmailVerify(true);
      return;
    }

    // Tài khoản Google → đặt hàng thẳng
    if (paymentMethod === "vnpay") { await handleVNPayCheckout(addr, freshItems); return; }
    await submitOrder(addr, "cod", freshItems);
  };

  // Callback khi verify email OTP xong
  const handleEmailVerified = async () => {
    if (!pendingOrder) return;
    const { addr, method, freshItems } = pendingOrder;
    setPendingOrder(null);

    if (method === "vnpay") {
      await handleVNPayCheckout(addr, freshItems);
    } else {
      await submitOrder(addr, method, freshItems);
    }
  };

  const handleVNPayCheckout = async (addr, freshItems) => {
    setPlacing(true);
    try {
      const orderData = buildOrderData(addr, "vnpay", freshItems);
      // Gửi toàn bộ order data — backend lưu tạm PendingVnpayPayment
      // Order thật CHỈ được tạo sau khi IPN/Return xác nhận thanh toán thành công
      const { data } = await api.post("/vnpay/create-payment-url", {
        ...orderData,
        amount:    total,
        orderInfo: `Thanh toan don hang`,
      }, { withCredentials: true });
      window.location.href = data.paymentUrl;
    } catch (err) {
      toast.error(err.response?.data?.message || "Không thể tạo link thanh toán VNPay");
      setPlacing(false);
    }
  };

  const submitOrder = async (addr, method, freshItems) => {
    setPlacing(true);
    try {
      await orderService.create(buildOrderData(addr, method, freshItems));
      toast.success("Đặt hàng thành công! 🎉");
      navigate("/orders");
    } catch (err) {
      toast.error(err.response?.data?.message || "Đặt hàng thất bại. Vui lòng thử lại.");
    } finally { setPlacing(false); }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  if (initializing || cartLoading) {
    return (
      <div className="min-h-screen bg-[#f5f5f7] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  const selectedAddr   = addresses.find(a => a._id === selectedAddressId);
  const displayedAddrs = showAllAddr ? addresses : addresses.slice(0, 2);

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

      {/* Email OTP verify khi đặt hàng (chỉ tài khoản local) */}
      <EmailVerifyModal
        open={showEmailVerify}
        onClose={() => { setShowEmailVerify(false); setPendingOrder(null); }}
        onVerified={handleEmailVerified}
        userEmail={user?.email || ""}
      />

      <div style={{ paddingTop: 136 }} className="pb-16">
        <div className="w-[90%] max-w-6xl mx-auto">

          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-5 transition-colors cursor-pointer"
          >
            <ArrowLeft size={15} /> Quay lại giỏ hàng
          </button>

          {/* Banner thông tin xác thực email cho tài khoản local */}
          {user && needsEmailVerification(user) && (
            <div className="mb-5 flex items-center gap-3 bg-violet-50 border border-violet-200 rounded-xl px-4 py-3 text-sm text-violet-700">
              <ShieldCheck size={16} className="shrink-0 text-violet-500" />
              <span>
                Khi đặt hàng, bạn sẽ nhận được mã OTP qua email <strong>{user.email}</strong> để xác thực.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 items-start">

            {/* ── Left column ───────────────────────────────────────────────── */}
            <div className="space-y-5">

              {/* Người đặt hàng */}
              {user && (
                <Section title="Người đặt hàng" icon={<User size={15} className="text-violet-500" />}>
                  <div className="flex items-center gap-3">
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user.displayName} className="w-10 h-10 rounded-full object-cover" />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-violet-100 flex items-center justify-center">
                        <span className="text-violet-600 font-bold text-sm">{(user.displayName || "U")[0].toUpperCase()}</span>
                      </div>
                    )}
                    <div>
                      <p className="font-bold text-slate-800">{user.displayName}</p>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </div>
                  </div>
                </Section>
              )}

              {/* Địa chỉ giao hàng */}
              <Section title="Địa chỉ giao hàng" icon={<MapPin size={15} className="text-violet-500" />}>
                {addrLoading ? (
                  <div className="space-y-3">{[1, 2].map(i => <div key={i} className="h-20 rounded-xl bg-slate-100 animate-pulse" />)}</div>
                ) : addresses.length === 0 ? (
                  <div className="text-center py-8">
                    <MapPin size={28} className="mx-auto mb-2 text-slate-200" />
                    <p className="text-sm text-slate-400 mb-3">Bạn chưa có địa chỉ nào.</p>
                    <Button size="sm" onClick={() => setAddrDialog({ mode: "create" })}>
                      <Plus size={13} className="mr-1" /> Thêm địa chỉ
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {displayedAddrs.map(addr => (
                      <AddressOption
                        key={addr._id}
                        addr={addr}
                        selected={addr._id === selectedAddressId}
                        shippingFee={isSameCity(addr) ? 0 : SHIP_FEE_OTHER}
                        onSelect={() => setSelectedAddressId(addr._id)}
                        onEdit={() => setAddrDialog({ mode: "edit", address: addr })}
                      />
                    ))}
                    {addresses.length > 2 && (
                      <button onClick={() => setShowAllAddr(v => !v)} className="text-sm text-violet-600 hover:text-violet-800 transition-colors cursor-pointer">
                        {showAllAddr ? "Ẩn bớt" : `Xem thêm ${addresses.length - 2} địa chỉ`}
                      </button>
                    )}
                    <button
                      onClick={() => setAddrDialog({ mode: "create" })}
                      className="flex items-center gap-1.5 text-sm font-semibold text-violet-600 hover:text-violet-800 transition-colors mt-1 cursor-pointer"
                    >
                      <Plus size={13} /> Thêm địa chỉ mới
                    </button>
                  </div>
                )}
              </Section>

              {/* Vận chuyển */}
              <Section title="Phương thức vận chuyển" icon={<Truck size={15} className="text-violet-500" />}>
                {selectedAddr ? (
                  <div className="rounded-xl border border-violet-200 bg-violet-50/40 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-slate-800 text-sm">
                          {isSameCity(selectedAddr) ? "Giao hàng nội thành Hải Phòng" : "Giao hàng toàn quốc"}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {isSameCity(selectedAddr) ? "Dự kiến 1-2 ngày làm việc" : "Dự kiến 2-5 ngày làm việc"}
                        </p>
                      </div>
                      <span className={`text-sm font-bold ${shippingFee === 0 ? "text-green-600" : "text-slate-700"}`}>
                        {shippingFee === 0 ? "MIỄN PHÍ" : fmt(shippingFee)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 py-4 text-center">Vui lòng chọn địa chỉ giao hàng để xem phí ship</p>
                )}
              </Section>

              {/* Thanh toán */}
              <Section title="Phương thức thanh toán" icon={<CreditCard size={15} className="text-violet-500" />}>
                <div className="space-y-2">
                  {PAYMENT_METHODS.map(pm => (
                    <PaymentOption key={pm.id} method={pm} selected={paymentMethod === pm.id} onSelect={() => setPaymentMethod(pm.id)} />
                  ))}
                </div>
                {paymentMethod === "vnpay" && (
                  <div className="mt-3 bg-blue-50 rounded-xl p-3 text-xs text-blue-700 flex items-start gap-2">
                    <span>🔐</span>
                    <span>Bạn sẽ được chuyển tới cổng thanh toán VNPay Sandbox để hoàn tất.</span>
                  </div>
                )}
                {paymentMethod === "zalopay" && (
                  <div className="mt-3 bg-yellow-50 rounded-xl p-3 text-xs text-yellow-700 flex items-start gap-2">
                    <span>⚠️</span>
                    <span>ZaloPay hiện chưa khả dụng. Vui lòng chọn VNPay hoặc COD.</span>
                  </div>
                )}
                <p className="text-xs text-slate-400 flex items-center gap-1 mt-3">
                  <ShieldCheck size={12} className="text-green-500" />
                  Toàn bộ giao dịch được bảo mật và mã hóa
                </p>
              </Section>

              {/* Ghi chú */}
              <Section title="Ghi chú đơn hàng" icon={null}>
                <textarea
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="Ghi chú cho người giao hàng (tùy chọn)..."
                  className="w-full h-20 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white resize-none focus:outline-none focus:ring-2 focus:ring-violet-300 placeholder:text-slate-300"
                />
              </Section>
            </div>

            {/* ── Right column ──────────────────────────────────────────────── */}
            <div className="space-y-4">
              <div className="bg-white rounded-2xl px-5 py-4" style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.08)" }}>
                <h3 className="font-black text-slate-800 text-sm mb-3">Đơn hàng ({cartItems.length} sản phẩm)</h3>
                <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                  {cartItems.map((item, idx) => <CartItemRow key={idx} item={item} />)}
                </div>
              </div>

              <div className="bg-white rounded-2xl px-5 py-4" style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.08)" }}>
                <div className="space-y-2 text-sm">
                  <Row label="Tạm tính" value={fmt(subtotal)} />
                  <Row
                    label="Vận chuyển"
                    value={shippingFee === 0 ? "MIỄN PHÍ" : fmt(shippingFee)}
                    valueClass={shippingFee === 0 ? "text-green-600 font-semibold" : ""}
                  />
                </div>
                <div className="border-t border-slate-100 mt-3 pt-3 flex justify-between items-center">
                  <span className="font-black text-slate-800">Tổng cộng</span>
                  <span className="font-black text-lg" style={{ color: "#7c3aed" }}>{fmt(total)}</span>
                </div>

                <Button
                  className="w-full mt-4 h-11 text-base font-bold"
                  style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}
                  onClick={handlePlaceOrder}
                  disabled={placing || !selectedAddressId || cartItems.length === 0 || paymentMethod === "zalopay"}
                >
                  {placing
                    ? <><Loader2 size={16} className="animate-spin mr-2" />Đang xử lý...</>
                    : paymentMethod === "vnpay"
                      ? "Thanh toán qua VNPay →"
                      : needsEmailVerification(user)
                        ? "Đặt hàng (xác thực email)"
                        : "Đặt hàng"
                  }
                </Button>

                <p className="text-xs text-slate-400 text-center mt-2">
                  Bằng cách đặt hàng, bạn đồng ý với điều khoản sử dụng của chúng tôi
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Address Dialog */}
      <Dialog open={!!addrDialog} onOpenChange={() => setAddrDialog(null)}>
        <DialogContent className="max-w-lg" aria-describedby={undefined} style={{ overflow: "visible" }}>
          <DialogHeader>
            <DialogTitle>{addrDialog?.mode === "create" ? "Thêm địa chỉ mới" : "Cập nhật địa chỉ"}</DialogTitle>
          </DialogHeader>
          {addrDialog && (
            <div style={{ overflow: "visible" }}>
              <AddressForm
                key={addrDialog.address?._id || "create"}
                defaultValues={addrDialog.address}
                onSubmit={addrDialog.mode === "create" ? handleCreateAddr : handleUpdateAddr}
                onCancel={() => setAddrDialog(null)}
                loading={addrSaving}
                user={user}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {showZaloMock && <ZaloPayMockModal onClose={() => setShowZaloMock(false)} />}
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────
function Section({ title, icon, children }) {
  return (
    <div className="bg-white rounded-2xl px-6 py-5" style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.08)" }}>
      {title && (
        <h2 className="font-black text-slate-800 text-base flex items-center gap-2 mb-4">
          {icon}{title}
        </h2>
      )}
      {children}
    </div>
  );
}

function AddressOption({ addr, selected, shippingFee, onSelect, onEdit }) {
  return (
    <div
      onClick={onSelect}
      className="relative rounded-xl p-4 border-2 cursor-pointer transition-all"
      style={{ borderColor: selected ? "#7c3aed" : "#e2e8f0", background: selected ? "rgba(124,58,237,0.04)" : "#fff" }}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center" style={{ borderColor: selected ? "#7c3aed" : "#cbd5e1" }}>
          {selected && <div className="w-2 h-2 rounded-full" style={{ background: "#7c3aed" }} />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-800 text-sm">{addr.fullName}</span>
            <span className="text-slate-400 text-xs">— {addr.phone}</span>
            {addr.isDefault && (
              <span className="text-xs px-1.5 py-0.5 rounded-full text-violet-600 font-semibold" style={{ background: "rgba(124,58,237,0.1)" }}>Mặc định</span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{addr.detail}, {addr.ward}, {addr.district}, {addr.province}</p>
          <p className={`text-xs mt-1 font-semibold ${shippingFee === 0 ? "text-green-600" : "text-slate-500"}`}>
            Ship: {shippingFee === 0 ? "Miễn phí (cùng Hải Phòng)" : "30.000đ (tỉnh ngoài)"}
          </p>
        </div>
        <button onClick={e => { e.stopPropagation(); onEdit(); }} className="text-xs text-slate-400 hover:text-violet-600 transition-colors flex-shrink-0 mt-0.5 cursor-pointer">Sửa</button>
      </div>
    </div>
  );
}

function PaymentOption({ method, selected, onSelect }) {
  return (
    <div
      onClick={() => !method.disabled && onSelect()}
      className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all ${method.disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
      style={{ borderColor: selected ? "#7c3aed" : "#e2e8f0", background: selected ? "rgba(124,58,237,0.04)" : "#fff" }}
    >
      <div className="w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center" style={{ borderColor: selected ? "#7c3aed" : "#cbd5e1" }}>
        {selected && <div className="w-2 h-2 rounded-full" style={{ background: "#7c3aed" }} />}
      </div>
      {method.logo
        ? <img src={method.logo} alt={method.label} className="h-5 object-contain flex-shrink-0" />
        : <span className="text-xl flex-shrink-0">{method.icon}</span>
      }
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-800">{method.label}</p>
        <p className="text-xs text-slate-400">{method.sub}</p>
      </div>
      {method.disabled && <span className="text-xs bg-slate-100 text-slate-400 px-2 py-0.5 rounded-full">Sắp có</span>}
    </div>
  );
}

function CartItemRow({ item }) {
  const name         = item.name      || item.product?.name || "Sản phẩm";
  const thumb        = item.thumbnail || item.product?.thumbnail;
  const variantLabel = item.variantLabel || [item.color, item.storage].filter(Boolean).join(" / ");
  const lineTotal    = item.price * item.quantity;
  const isOutOfStock = item.maxStock === 0;
  return (
    <div className={`flex items-center gap-3 rounded-lg p-1.5 ${isOutOfStock ? "bg-red-50" : ""}`}>
      <div className="relative flex-shrink-0">
        <div className={`w-12 h-12 rounded-lg bg-slate-100 overflow-hidden ${isOutOfStock ? "opacity-50" : ""}`}>
          {thumb
            ? <img src={thumb} alt={name} className="w-full h-full object-cover" />
            : <div className="w-full h-full flex items-center justify-center text-slate-300 text-xs">IMG</div>
          }
        </div>
        <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full text-white text-[10px] flex items-center justify-center font-bold" style={{ background: "#7c3aed" }}>
          {item.quantity}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-slate-700 truncate">{name}</p>
        {variantLabel && <p className="text-xs text-slate-400">{variantLabel}</p>}
        {isOutOfStock
          ? <p className="text-[10px] font-bold text-red-600 leading-tight">⚠ Hết hàng</p>
          : item.strikePrice && (
            <p className="text-[10px] text-slate-400 line-through leading-tight">
              {formatPrice(item.strikePrice)}
            </p>
          )
        }
      </div>
      <span className={`text-xs font-bold flex-shrink-0 ${isOutOfStock ? "text-slate-400 line-through" : "text-slate-700"}`}>
        {formatPrice(lineTotal)}
      </span>
    </div>
  );
}

function Row({ label, value, valueClass = "" }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-500">{label}</span>
      <span className={`font-semibold text-slate-700 ${valueClass}`}>{value}</span>
    </div>
  );
}
