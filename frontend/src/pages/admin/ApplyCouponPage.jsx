import { useState, useEffect, useMemo } from "react";
import { ArrowLeft, Search, Check, ShieldCheck, ShieldX, Trash2, Star } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router";
import { couponService } from "@/services/couponService";
import { productService } from "@/services/productService";
import { brandService } from "@/services/brandService";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import {
  isCouponActive,
  isCouponApplicable,
  getCouponStatus,
  formatCouponValue,
  calcFinalPrice,
  getCheapestVariant,
} from "@/lib/couponUtils";

function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

// ─── Reusable: badge góc trên trái card ──────────────────────────────────────
export function CouponCornerBadge({ hasCoupon, totalDiscountPct, baseDiscountPct }) {
  if (hasCoupon && totalDiscountPct > 0) {
    return (
      <div className="absolute top-0 left-0 z-10">
        <div className="bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-tl-lg rounded-br-lg shadow-sm leading-tight select-none">
          -{totalDiscountPct}%
        </div>
      </div>
    );
  }
  if (!hasCoupon && baseDiscountPct > 0) {
    return (
      <div className="absolute top-0 left-0 z-10">
        <div className="bg-violet-100 text-violet-600 border border-violet-300 text-[10px] font-bold px-2 py-0.5 rounded-tl-lg rounded-br-lg shadow-sm leading-tight select-none">
          -{baseDiscountPct}%
        </div>
      </div>
    );
  }
  return null;
}

// ─── Reusable: star rating ───────────────────────────────────────────────────
export function StarRating({ value, count }) {
  const rounded = Math.round((value || 0) * 10) / 10;
  return (
    <div className="flex items-center gap-0.5">
      <Star className="size-3 fill-amber-400 text-amber-400 shrink-0" />
      <span className="text-xs font-medium text-amber-600">
        {rounded > 0 ? rounded.toFixed(1) : "—"}
      </span>
      {count != null && count > 0 && (
        <span className="text-xs text-muted-foreground">({count})</span>
      )}
    </div>
  );
}

// ─── Reusable ProductCard ─────────────────────────────────────────────────────
export function ProductCard({
  product,
  mode = "view",
  isSelected = false,
  isMarkedForRemoval = false,
  onToggle,
  allCoupons = [],
}) {
  const displayVariant = getCheapestVariant(product);
  const price = displayVariant?.price || 0;
  const comparePrice = displayVariant?.comparePrice || 0;

  const appliedCoupons = useMemo(() => allCoupons.filter(c =>
    isCouponActive(c) &&
    (c.applicableProducts || []).some(p =>
      (typeof p === "object" ? p._id : p) === product._id
    )
  ), [allCoupons, product._id]);

  const finalPrice = useMemo(
    () => calcFinalPrice(price, appliedCoupons),
    [appliedCoupons, price]
  );

  const refPrice = comparePrice > price ? comparePrice : 0;
  const baseDiscountPct = refPrice ? Math.round((refPrice - price) / refPrice * 100) : 0;
  const totalDiscountPct = refPrice ? Math.round((refPrice - finalPrice) / refPrice * 100) : 0;
  const hasCoupon = appliedCoupons.length > 0;

  const borderClass =
    mode === "remove"
      ? isMarkedForRemoval
        ? "border-destructive bg-destructive/5"
        : "border-amber-300 bg-amber-50/30 hover:border-destructive/50"
      : mode === "select"
      ? isSelected
        ? "border-primary bg-primary/5"
        : "border-border hover:border-primary/50"
      : "border-border";

  return (
    <label
      className={`relative border rounded-lg p-3 transition-all overflow-hidden ${
        mode !== "view" ? "cursor-pointer hover:shadow-sm" : ""
      } ${borderClass}`}
    >
      {mode !== "view" && (
        <input
          type="checkbox"
          className="sr-only"
          checked={mode === "remove" ? isMarkedForRemoval : isSelected}
          onChange={() => onToggle && onToggle(product._id)}
        />
      )}
      <CouponCornerBadge
        hasCoupon={hasCoupon}
        totalDiscountPct={totalDiscountPct}
        baseDiscountPct={baseDiscountPct}
      />
      {mode === "select" && isSelected && (
        <div className="absolute top-2 right-2 size-5 rounded-full bg-primary flex items-center justify-center z-10">
          <Check className="size-3 text-white" />
        </div>
      )}
      {mode === "remove" && (
        <div className={`absolute top-2 right-2 size-5 rounded-full flex items-center justify-center z-10 ${
          isMarkedForRemoval ? "bg-destructive" : "bg-amber-500"
        }`}>
          {isMarkedForRemoval
            ? <Trash2 className="size-3 text-white" />
            : <ShieldCheck className="size-3 text-white" />}
        </div>
      )}
      <div className="aspect-square bg-muted rounded mb-2 overflow-hidden">
        {product.thumbnail ? (
          <img src={product.thumbnail} alt={product.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">
            No image
          </div>
        )}
      </div>
      <p className="text-sm font-medium line-clamp-2 mb-0.5">{product.name}</p>
      <p className="text-xs text-muted-foreground mb-1">{product.brand?.name || "N/A"}</p>
      <div className="flex items-end justify-between gap-1">
        <div>
          <p className="text-sm font-bold text-primary leading-tight">
            {finalPrice.toLocaleString("vi-VN", { maximumFractionDigits: 0 })}đ
          </p>
          {comparePrice && comparePrice > finalPrice && (
            <p className="text-xs text-muted-foreground line-through leading-tight">
              {comparePrice.toLocaleString("vi-VN")}đ
            </p>
          )}
        </div>
        <StarRating value={product.avgRating} count={product.reviewCount} />
      </div>
      {mode === "remove" && (
        <Badge
          className={`mt-1.5 text-xs w-full justify-center ${
            isMarkedForRemoval
              ? "bg-red-100 text-red-700 border-red-300"
              : "bg-amber-100 text-amber-700 border-amber-300"
          }`}
        >
          {isMarkedForRemoval ? "Sẽ bỏ mã" : "Đã áp mã"}
        </Badge>
      )}
    </label>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function ApplyCouponPage() {
  const navigate = useNavigate();
  const [coupons, setCoupons] = useState([]);
  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [selectedCoupon, setSelectedCoupon] = useState("none");
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [brandFilter, setBrandFilter] = useState("all");
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [activeTab, setActiveTab] = useState("unused");
  const [selectedToRemove, setSelectedToRemove] = useState([]);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const debouncedSearch = useDebounce(search, 400);

  useEffect(() => {
    couponService.getAll({ limit: 999 })
      .then(res => setCoupons(res.coupons || []))
      .catch(() => toast.error("Không thể tải danh sách mã giảm giá"));
    brandService.getAll({ limit: 999 })
      .then(res => setBrands(res.brands || []))
      .catch(() => toast.error("Không thể tải danh sách thương hiệu"));
    productService.getAdminList({ limit: 999 })
      .then(res => setProducts(res.products || []))
      .catch(() => toast.error("Không thể tải danh sách sản phẩm"));
  }, []);

  useEffect(() => {
    setSelectedProducts([]);
    setSelectedToRemove([]);
    setActiveTab("unused");
  }, [selectedCoupon]);

  const selectedCouponData = selectedCoupon !== "none"
    ? coupons.find(c => c._id === selectedCoupon)
    : null;

  // Phân nhóm coupon theo trạng thái để hiển thị trong dropdown
  const couponGroups = useMemo(() => {
    const active = [], upcoming = [], inactive = [];
    for (const c of coupons) {
      const { status } = getCouponStatus(c);
      if (status === "active") active.push(c);
      else if (status === "upcoming") upcoming.push(c);
      else inactive.push(c);
    }
    return { active, upcoming, inactive };
  }, [coupons]);

  const alreadyAppliedIds = useMemo(() => {
    if (!selectedCouponData) return new Set();
    return new Set(
      (selectedCouponData.applicableProducts || []).map(p =>
        typeof p === "object" ? p._id : p
      )
    );
  }, [selectedCouponData]);

  // Lọc sản phẩm — dùng variant rẻ nhất (nhất quán với ProductCard)
  const baseFilteredProducts = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    const min = parseFloat(minPrice) || 0;
    const max = parseFloat(maxPrice) || Infinity;
    return products.filter(p => {
      if (q && !p.name?.toLowerCase().includes(q)) return false;
      if (brandFilter && brandFilter !== "all") {
        if (p.brand?._id !== brandFilter && p.brand !== brandFilter) return false;
      }
      const cheapest = getCheapestVariant(p);
      const price = cheapest?.price || 0;
      return price >= min && price <= max;
    });
  }, [products, debouncedSearch, brandFilter, minPrice, maxPrice]);

  const usedProducts = useMemo(
    () => baseFilteredProducts.filter(p => alreadyAppliedIds.has(p._id)),
    [baseFilteredProducts, alreadyAppliedIds]
  );
  const unusedProducts = useMemo(
    () => baseFilteredProducts.filter(p => !alreadyAppliedIds.has(p._id)),
    [baseFilteredProducts, alreadyAppliedIds]
  );

  // Chỉ mã đang active mới cho phép áp thêm sản phẩm
  const canApplySelected = selectedCouponData ? isCouponApplicable(selectedCouponData) : false;

  const toggleProduct = (id) => {
    if (alreadyAppliedIds.has(id)) { toast.warning("Sản phẩm này đã được áp mã rồi!"); return; }
    setSelectedProducts(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };
  const toggleAll = () => {
    if (selectedProducts.length === unusedProducts.length && unusedProducts.length > 0)
      setSelectedProducts([]);
    else setSelectedProducts(unusedProducts.map(p => p._id));
  };
  const toggleToRemove = (id) =>
    setSelectedToRemove(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const toggleAllToRemove = () => {
    if (selectedToRemove.length === usedProducts.length && usedProducts.length > 0)
      setSelectedToRemove([]);
    else setSelectedToRemove(usedProducts.map(p => p._id));
  };

  const handleRemove = () => {
    if (!selectedCoupon || selectedCoupon === "none") return toast.error("Vui lòng chọn mã giảm giá");
    if (selectedToRemove.length === 0) return toast.error("Vui lòng chọn sản phẩm cần bỏ mã");
    setConfirmRemove(true);
  };

  const handleConfirmRemove = async () => {
    setRemoving(true);
    try {
      const remaining = [...alreadyAppliedIds].filter(id => !selectedToRemove.includes(id));
      await couponService.update(selectedCoupon, { applicableProducts: remaining });
      toast.success(`Đã bỏ mã khỏi ${selectedToRemove.length} sản phẩm!`);
      const res = await couponService.getAll({ limit: 999 });
      setCoupons(res.coupons || []);
      setSelectedToRemove([]);
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi bỏ mã");
    } finally {
      setRemoving(false);
      setConfirmRemove(false);
    }
  };

  const handleApply = async () => {
    if (!selectedCoupon || selectedCoupon === "none") return toast.error("Vui lòng chọn mã giảm giá");
    if (selectedProducts.length === 0) return toast.error("Vui lòng chọn ít nhất 1 sản phẩm chưa áp mã");
    if (selectedProducts.some(id => alreadyAppliedIds.has(id))) return toast.error("Có sản phẩm đã được áp mã này!");
    setSaving(true);
    try {
      const merged = [...new Set([...alreadyAppliedIds, ...selectedProducts])];
      await couponService.update(selectedCoupon, { applicableProducts: merged });
      toast.success(`Đã áp mã cho ${selectedProducts.length} sản phẩm mới!`);
      // Refresh coupon list & stay on page — do NOT navigate away
      const res = await couponService.getAll({ limit: 999 });
      setCoupons(res.coupons || []);
      setSelectedProducts([]);
      setActiveTab("used"); // switch to "đã áp mã" tab so user sees the result
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi áp mã");
    } finally { setSaving(false); }
  };

  return (
    <div className="max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/admin/coupons")}>
          <ArrowLeft className="size-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Áp mã giảm giá cho sản phẩm</h1>
          <p className="text-sm text-muted-foreground">Chọn mã và các sản phẩm muốn áp dụng</p>
        </div>
      </div>

      {/* Coupon selection */}
      <div className="bg-card border rounded-lg p-4 space-y-3">
        <Label>Chọn mã giảm giá</Label>
        <Select value={selectedCoupon} onValueChange={setSelectedCoupon}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="-- Chọn mã --" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">
              <span className="text-muted-foreground italic">Không — xem tất cả sản phẩm</span>
            </SelectItem>

            {couponGroups.active.length > 0 && (
              <>
                <div className="px-2 py-1 text-[10px] font-semibold uppercase text-green-600 tracking-wide">
                  Đang hoạt động ({couponGroups.active.length})
                </div>
                {couponGroups.active.map(c => (
                  <SelectItem key={c._id} value={c._id}>
                    <span className="font-mono font-bold">{c.code}</span>
                    {" — "}
                    <span className="text-muted-foreground">{formatCouponValue(c)}</span>
                    {c.applicableProducts?.length > 0 && (
                      <span className="ml-2 text-xs text-amber-600">({c.applicableProducts.length} sp đã áp)</span>
                    )}
                  </SelectItem>
                ))}
              </>
            )}

            {couponGroups.upcoming.length > 0 && (
              <>
                <div className="px-2 py-1 text-[10px] font-semibold uppercase text-yellow-600 tracking-wide">
                  Sắp diễn ra ({couponGroups.upcoming.length})
                </div>
                {couponGroups.upcoming.map(c => (
                  <SelectItem key={c._id} value={c._id}>
                    <span className="font-mono font-bold text-muted-foreground">{c.code}</span>
                    {" — "}
                    <span className="text-muted-foreground">{formatCouponValue(c)}</span>
                    {c.applicableProducts?.length > 0 && (
                      <span className="ml-2 text-xs text-amber-600">({c.applicableProducts.length} sp đã áp)</span>
                    )}
                  </SelectItem>
                ))}
              </>
            )}

            {couponGroups.inactive.length > 0 && (
              <>
                <div className="px-2 py-1 text-[10px] font-semibold uppercase text-muted-foreground tracking-wide">
                  Đã tắt / Hết hạn ({couponGroups.inactive.length})
                </div>
                {couponGroups.inactive.map(c => (
                  <SelectItem key={c._id} value={c._id}>
                    <span className="font-mono font-bold text-muted-foreground line-through">{c.code}</span>
                    {" — "}
                    <span className="text-muted-foreground">{formatCouponValue(c)}</span>
                    {c.applicableProducts?.length > 0 && (
                      <span className="ml-2 text-xs text-amber-600">({c.applicableProducts.length} sp đã áp)</span>
                    )}
                  </SelectItem>
                ))}
              </>
            )}
          </SelectContent>
        </Select>

        {selectedCouponData && (() => {
          const { label, variant } = getCouponStatus(selectedCouponData);
          return (
            <div className="flex gap-2 items-center text-sm flex-wrap">
              <Badge variant={selectedCouponData.type === "percent" ? "info" : "default"}>
                {formatCouponValue(selectedCouponData)}
              </Badge>
              <Badge variant={variant}>{label}</Badge>
              {selectedCouponData.description && (
                <span className="text-muted-foreground">{selectedCouponData.description}</span>
              )}
              {alreadyAppliedIds.size > 0 && (
                <Badge className="bg-amber-100 text-amber-700 border-amber-300 gap-1">
                  <ShieldCheck className="size-3" />
                  {alreadyAppliedIds.size} sản phẩm đã được áp mã này
                </Badge>
              )}
              {!canApplySelected && (
                <span className="text-xs text-destructive">
                  ⚠ Mã không hoạt động — chỉ xem / bỏ mã, không thể áp thêm.
                </span>
              )}
            </div>
          );
        })()}
      </div>

      {/* Filters */}
      <div className="bg-card border rounded-lg p-4 space-y-3">
        <h3 className="font-semibold">Lọc sản phẩm</h3>
        <div className="grid grid-cols-4 gap-3">
          <div className="col-span-2 relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input placeholder="Tìm tên sản phẩm..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={brandFilter} onValueChange={setBrandFilter}>
            <SelectTrigger><SelectValue placeholder="Thương hiệu" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả thương hiệu</SelectItem>
              {brands.map(b => <SelectItem key={b._id} value={b._id}>{b.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="flex gap-2">
            <Input type="number" placeholder="Giá từ" value={minPrice} onChange={e => setMinPrice(e.target.value)} />
            <Input type="number" placeholder="Đến" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} />
          </div>
        </div>
      </div>

      {/* Product area */}
      <div className="bg-card border rounded-lg p-4">
        {selectedCoupon === "none" ? (
          <>
            <p className="text-sm text-muted-foreground mb-3">
              <span className="font-semibold">{baseFilteredProducts.length}</span> sản phẩm!
            </p>
            {baseFilteredProducts.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Không tìm thấy sản phẩm</p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[600px] overflow-y-auto">
                {baseFilteredProducts.map(product => (
                  <ProductCard key={product._id} product={product} mode="view" allCoupons={coupons} />
                ))}
              </div>
            )}
          </>
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <div className="flex items-center justify-between mb-4">
              <TabsList>
                <TabsTrigger value="unused" className="gap-2">
                  <ShieldX className="size-4" />
                  Chưa áp mã
                  <Badge variant="secondary" className="ml-1">{unusedProducts.length}</Badge>
                </TabsTrigger>
                <TabsTrigger value="used" className="gap-2">
                  <ShieldCheck className="size-4" />
                  Đã áp mã
                  <Badge variant="secondary" className="ml-1 bg-amber-100 text-amber-700">{usedProducts.length}</Badge>
                </TabsTrigger>
              </TabsList>
              {activeTab === "unused" && canApplySelected && (
                <Button variant="outline" size="sm" onClick={toggleAll}>
                  {selectedProducts.length === unusedProducts.length && unusedProducts.length > 0 ? "Bỏ chọn tất cả" : "Chọn tất cả"}
                </Button>
              )}
            </div>

            <TabsContent value="unused">
              {unusedProducts.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  Tất cả sản phẩm đã được áp mã này rồi hoặc không tìm thấy sản phẩm phù hợp
                </p>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground mb-3">
                    {canApplySelected ? (
                      <>Đã chọn <span className="font-semibold text-primary">{selectedProducts.length}</span> / {unusedProducts.length} sản phẩm</>
                    ) : (
                      <span>{unusedProducts.length} sản phẩm — mã không hoạt động, không thể áp thêm</span>
                    )}
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[500px] overflow-y-auto">
                    {unusedProducts.map(product => (
                      <ProductCard
                        key={product._id} product={product}
                        mode={canApplySelected ? "select" : "view"}
                        isSelected={selectedProducts.includes(product._id)}
                        onToggle={canApplySelected ? toggleProduct : undefined}
                        allCoupons={coupons}
                      />
                    ))}
                  </div>
                </>
              )}
            </TabsContent>

            <TabsContent value="used">
              {usedProducts.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">Chưa có sản phẩm nào được áp mã này</p>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm text-muted-foreground">
                      <span className="font-semibold text-amber-600">{usedProducts.length}</span> sản phẩm đã áp mã —{" "}
                      <span className="text-xs">chọn để bỏ mã</span>
                    </p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={toggleAllToRemove}>
                        {selectedToRemove.length === usedProducts.length && usedProducts.length > 0 ? "Bỏ chọn tất cả" : "Chọn tất cả"}
                      </Button>
                      {selectedToRemove.length > 0 && (
                        <Button variant="destructive" size="sm" onClick={handleRemove} disabled={removing}>
                          <Trash2 className="size-3.5 mr-1" />
                          {removing ? "Đang xử lý..." : `Bỏ mã (${selectedToRemove.length})`}
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[500px] overflow-y-auto">
                    {usedProducts.map(product => (
                      <ProductCard
                        key={product._id} product={product} mode="remove"
                        isMarkedForRemoval={selectedToRemove.includes(product._id)}
                        onToggle={toggleToRemove}
                        allCoupons={coupons}
                      />
                    ))}
                  </div>
                </>
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>

      {/* Actions */}
      {selectedCoupon !== "none" && (
        <div className="flex gap-3 justify-end">
          <Button variant="outline" onClick={() => navigate("/admin/coupons")}>
            Quay lại danh sách
          </Button>
          {canApplySelected && (
            <Button onClick={handleApply} disabled={saving || selectedProducts.length === 0}>
              {saving ? "Đang lưu..." : selectedProducts.length > 0 ? `Áp mã cho ${selectedProducts.length} sản phẩm` : "Chọn sản phẩm để áp mã"}
            </Button>
          )}
        </div>
      )}

      <ConfirmModal
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        onConfirm={handleConfirmRemove}
        title="Bỏ mã giảm giá"
        description={`Bỏ mã "${selectedCouponData?.code}" khỏi ${selectedToRemove.length} sản phẩm đã chọn?`}
        variant="danger"
        confirmLabel="Bỏ mã"
        loading={removing}
      />
    </div>
  );
}
