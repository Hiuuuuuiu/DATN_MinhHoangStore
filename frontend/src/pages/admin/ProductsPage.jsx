import { useState, useEffect } from "react";
import { Pencil, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { productService } from "@/services/productService";
import { brandService } from "@/services/brandService";
import { calcFinalPrice, getCheapestVariant } from "@/lib/couponUtils";
import { useAdminData } from "@/hooks/useAdminData";
import { useDebounce } from "@/hooks/useDebounce";
import { AdminTable } from "@/components/admin/AdminTable";
import { TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { CreateProductForm } from "@/components/product/CreateProductForm";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const statusVariant = { draft: "secondary", published: "success", discontinued: "destructive" };
const statusLabel   = { draft: "Nháp", published: "Công khai", discontinued: "Ngừng bán" };

// ─── Filter Bar ───────────────────────────────────────────────────────────────

function ProductFilterBar({ brands, filters, onChange, onReset }) {
  const [minInput, setMinInput] = useState(filters.minPrice || "");
  const [maxInput, setMaxInput] = useState(filters.maxPrice || "");

  useEffect(() => {
    setMinInput(filters.minPrice || "");
    setMaxInput(filters.maxPrice || "");
  }, [filters.minPrice, filters.maxPrice]);

  const applyPrice = () =>
    onChange({
      minPrice: minInput ? Number(minInput) : "",
      maxPrice: maxInput ? Number(maxInput) : "",
    });

  const hasActive =
    filters.brand || filters.status || filters.stock ||
    filters.promotion || filters.sort !== "newest" ||
    filters.minPrice || filters.maxPrice;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={filters.brand || "all"} onValueChange={(v) => onChange({ brand: v === "all" ? "" : v })}>
        <SelectTrigger className="h-9 w-36 text-xs border-[2px] border-border/50"><SelectValue placeholder="Hãng" /></SelectTrigger>
        <SelectContent className="border-[2px] border-border/50">
          <SelectItem value="all">Tất cả hãng</SelectItem>
          {brands.map((b) => <SelectItem key={b._id} value={b._id}>{b.name}</SelectItem>)}
        </SelectContent>
      </Select>

      <Select value={filters.status || "all"} onValueChange={(v) => onChange({ status: v === "all" ? "" : v })}>
        <SelectTrigger className="h-9 w-36 text-xs border-[2px] border-border/50"><SelectValue placeholder="Trạng thái" /></SelectTrigger>
        <SelectContent className="border-[2px] border-border/50">
          <SelectItem value="all">Tất cả trạng thái</SelectItem>
          <SelectItem value="published">Công khai</SelectItem>
          <SelectItem value="draft">Bản nháp</SelectItem>
          <SelectItem value="discontinued">Ngừng bán</SelectItem>
        </SelectContent>
      </Select>

      <Select value={filters.stock || "all"} onValueChange={(v) => onChange({ stock: v === "all" ? "" : v })}>
        <SelectTrigger className="h-9 w-36 text-xs border-[2px] border-border/50"><SelectValue placeholder="Tồn kho" /></SelectTrigger>
        <SelectContent className="border-[2px] border-border/50">
          <SelectItem value="all">Tất cả kho</SelectItem>
          <SelectItem value="instock">Còn hàng</SelectItem>
          <SelectItem value="outofstock">Hết hàng</SelectItem>
        </SelectContent>
      </Select>

      <Select value={filters.promotion || "all"} onValueChange={(v) => onChange({ promotion: v === "all" ? "" : v })}>
        <SelectTrigger className="h-9 w-36 text-xs border-[2px] border-border/50"><SelectValue placeholder="Khuyến mãi" /></SelectTrigger>
        <SelectContent className="border-[2px] border-border/50">
          <SelectItem value="all">Tất cả</SelectItem>
          <SelectItem value="yes">Đang giảm giá</SelectItem>
          <SelectItem value="no">Không giảm giá</SelectItem>
        </SelectContent>
      </Select>

      <Select value={filters.sort || "newest"} onValueChange={(v) => onChange({ sort: v })}>
        <SelectTrigger className="h-9 w-40 text-xs border-[2px] border-border/50"><SelectValue placeholder="Sắp xếp" /></SelectTrigger>
        <SelectContent className="border-[2px] border-border/50">
          <SelectItem value="newest">Mới nhất</SelectItem>
          <SelectItem value="oldest">Cũ nhất</SelectItem>
          <SelectItem value="price_asc">Giá: thấp → cao</SelectItem>
          <SelectItem value="price_desc">Giá: cao → thấp</SelectItem>
        </SelectContent>
      </Select>

      <div className="flex items-center gap-1">
        <Input type="number" placeholder="Giá từ" className="h-9 w-28 text-xs"
          value={minInput} onChange={(e) => setMinInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && applyPrice()} min={0} />
        <span className="text-xs text-muted-foreground">–</span>
        <Input type="number" placeholder="Giá đến" className="h-9 w-28 text-xs"
          value={maxInput} onChange={(e) => setMaxInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && applyPrice()} min={0} />
        <Button size="sm" className="h-9 text-xs px-4 mx-3" onClick={applyPrice}>Áp dụng</Button>
      </div>

      {hasActive && (
        <Button variant="ghost" size="sm" className="h-9 text-xs gap-1 text-muted-foreground" onClick={onReset}>
          <X className="size-3" /> Xoá filter
        </Button>
      )}
    </div>
  );
}

// ─── Build payload helper ─────────────────────────────────────────────────────

function buildPayload(data) {
  return {
    ...data,
    regionCode: data.originType === "nhap_khau" ? (data.regionCode || "") : "",
    tags: data.tags
      ? data.tags.split(",").map((t) => t.trim()).filter(Boolean)
      : [],
    specs: {
      ...data.specs,
      connectivity: data.specs?.connectivity
        ? data.specs.connectivity.split(",").map((c) => c.trim()).filter(Boolean)
        : [],
    },
    variants: data.variants?.map((v) => ({
      ...v,
      comparePrice: v.comparePrice || undefined,
      sku: v.sku || undefined,
    })),
  };
}

// ─── Products Page ────────────────────────────────────────────────────────────

export default function ProductsPage() {
  const { data, total, totalPages, loading, params, updateParams, setPage, refetch } =
    useAdminData(productService.getAdminList);

  const [brands,  setBrands]  = useState([]);
  const [dialog,  setDialog]  = useState(null); // { mode: "create" | "edit", product?, defaultValues? }
  const [saving,  setSaving]  = useState(false);
  const [search,  setSearch]  = useState("");
  const debouncedSearch = useDebounce(search, 400);

  const [filters, setFilters] = useState({
    brand: "", status: "", stock: "", promotion: "", sort: "newest", minPrice: "", maxPrice: "",
  });

  useEffect(() => {
    brandService.getAll().then((res) => setBrands(res.brands || [])).catch(console.error);
  }, []);

  useEffect(() => {
    updateParams({ search: debouncedSearch });
  }, [debouncedSearch]);

  const handleFilterChange = (changed) => {
    const next = { ...filters, ...changed };
    setFilters(next);
    updateParams(next);
  };

  const handleFilterReset = () => {
    const reset = { brand: "", status: "", stock: "", promotion: "", sort: "newest", minPrice: "", maxPrice: "" };
    setFilters(reset);
    updateParams(reset);
  };

  // ── CRUD handlers ───────────────────────────────────────────────────────────

  const handleCreate = async (data) => {
    setSaving(true);
    try {
      await productService.create(buildPayload(data));
      toast.success("Tạo sản phẩm thành công!");
      setDialog(null);
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi tạo sản phẩm");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (data) => {
    setSaving(true);
    try {
      await productService.update(dialog.product._id, buildPayload(data));
      toast.success("Cập nhật thành công!");
      setDialog(null);
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi cập nhật");
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (product) => {
    setDialog({
      mode: "edit",
      product,
      defaultValues: {
        ...product,
        brand:      product.brand?._id || product.brand,
        originType: product.originType || "chinh_hang_vna",
        regionCode: product.regionCode || "",
        description: Array.isArray(product.description) ? product.description : [],
        images:      product.images   || [],
        imageIds:    product.imageIds || [],
        tags: Array.isArray(product.tags) ? product.tags.join(", ") : "",
        specs: {
          ...product.specs,
          connectivity: Array.isArray(product.specs?.connectivity)
            ? product.specs.connectivity.join(", ")
            : "",
        },
        variants: product.variants?.map((v) => ({
          ...v,
          images:   v.images   || [],
          imageIds: v.imageIds || [],
        })),
      },
    });
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <>
      <AdminTable
        title="Sản phẩm"
        actions={
          <>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input placeholder="Tìm theo tên, hãng..." className="pl-8 h-9 w-64"
                value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Button size="sm" onClick={() => setDialog({ mode: "create" })}>
              <Plus className="size-4" /> Thêm sản phẩm
            </Button>
          </>
        }
        filters={
          <ProductFilterBar brands={brands} filters={filters}
            onChange={handleFilterChange} onReset={handleFilterReset} />
        }
        columns={[
          { key: "thumb",    label: "Ảnh",         className: "w-14" },
          { key: "name",     label: "Tên sản phẩm" },
          { key: "brand",    label: "Hãng" },
          { key: "origin",   label: "Loại hàng" },
          { key: "variants", label: "Biến thể" },
          { key: "coupons",  label: "Mã KM" },
          { key: "status",   label: "Trạng thái" },
          { key: "stock",    label: "Tồn kho" },
          { key: "actions",  label: "", className: "w-24" },
        ]}
        data={data}
        total={total}
        totalPages={totalPages}
        page={params.page}
        onPageChange={setPage}
        loading={loading}
        emptyMessage="Chưa có sản phẩm nào"
        renderRow={(product) => {
          const totalStock     = product.variants?.reduce((s, v) => s + v.stock, 0) ?? 0;
          const displayVariant = getCheapestVariant(product);
          const basePrice      = displayVariant?.price || 0;
          const comparePrice   = displayVariant?.comparePrice || 0;
          const finalPrice     = calcFinalPrice(basePrice, product.activeCoupons || []);

          const refPrice        = comparePrice > basePrice ? comparePrice : 0;
          const baseDiscountPct = refPrice ? Math.round(((refPrice - basePrice) / refPrice) * 100) : 0;
          const totalDiscountPct = refPrice ? Math.round(((refPrice - finalPrice) / refPrice) * 100) : 0;

          const originLabel = {
            chinh_hang_vna: "VN/A",
            nhap_khau:       `NK${product.regionCode ? ` · ${product.regionCode}` : ""}`,
          }[product.originType] || "—";

          return (
            <TableRow key={product._id}>
              <TableCell>
                {product.thumbnail
                  ? <img src={product.thumbnail} alt={product.name} className="h-10 w-10 rounded object-cover" />
                  : <div className="flex h-10 w-10 items-center justify-center rounded bg-muted text-xs">📱</div>
                }
              </TableCell>

              <TableCell>
                <p className="text-sm font-medium">{product.name}</p>
                <p className="text-xs text-muted-foreground">
                  {finalPrice > 0
                    ? `Từ ${Math.round(finalPrice).toLocaleString("vi-VN")}đ`
                    : "Chưa có giá"}
                </p>
              </TableCell>

              <TableCell className="text-sm">{product.brand?.name || "—"}</TableCell>

              {/* Loại hàng + Region Code */}
              <TableCell>
                <span className="text-xs text-muted-foreground">{originLabel}</span>
              </TableCell>

              <TableCell className="text-sm">{product.variants?.length ?? 0} biến thể</TableCell>

              <TableCell>
                <div className="flex flex-wrap items-center gap-1">
                  {product.activeCoupons?.length > 0 ? (
                    <span title={`Các mã: ${product.activeCoupons.map((c) => c.code).join(", ")}`}
                      className="inline-flex items-center rounded border border-orange-200 bg-orange-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-orange-700">
                      -{totalDiscountPct}%
                    </span>
                  ) : baseDiscountPct > 0 ? (
                    <span className="inline-flex items-center rounded border border-violet-400 bg-violet-50 px-1.5 py-0.5 text-xs font-semibold text-violet-600">
                      -{baseDiscountPct}%
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </div>
              </TableCell>

              <TableCell>
                <Badge variant={statusVariant[product.status]}>{statusLabel[product.status]}</Badge>
              </TableCell>

              <TableCell className="text-sm">
                <span className={totalStock === 0 ? "font-medium text-destructive" : ""}>{totalStock}</span>
              </TableCell>

              <TableCell>
                <Button variant="ghost" size="icon-sm" onClick={() => openEdit(product)}>
                  <Pencil className="size-3.5" />
                </Button>
              </TableCell>
            </TableRow>
          );
        }}
      />

      {/* ── Dialog ──────────────────────────────────────────────────────────── */}
      <Dialog open={!!dialog} onOpenChange={(open) => { if (!open && !saving) setDialog(null); }}>
        <DialogContent
          positioned
          className="overflow-hidden p-0 flex flex-col gap-0 rounded-[5px]"
          overlayClassName="[left:var(--sidebar-w,240px)]"
          style={{
            left: "calc(var(--sidebar-w, 240px) + (100vw - var(--sidebar-w, 240px)) * 0.025)",
            top: "2.5vh",
            width: "calc((100vw - var(--sidebar-w, 240px)) * 0.95)",
            height: "95vh",
          }}
          aria-describedby={undefined}
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={() => !saving && setDialog(null)}
        >
          <DialogHeader className="px-5 py-3 border-b border-border flex-shrink-0">
            <DialogTitle>
              {dialog?.mode === "create" ? "Thêm sản phẩm" : "Sửa sản phẩm"}
            </DialogTitle>
          </DialogHeader>

          {dialog && (
            <div className="flex-1 overflow-hidden">
              <CreateProductForm
                key={dialog.product?._id || "create"}
                brands={brands}
                defaultValues={dialog.defaultValues}
                onSubmit={dialog.mode === "create" ? handleCreate : handleUpdate}
                loading={saving}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}