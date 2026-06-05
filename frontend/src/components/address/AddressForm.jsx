import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const PROVINCES_API = "https://provinces.open-api.vn/api";

const addressSchema = z.object({
  detail:    z.string().min(5, "Địa chỉ cụ thể quá ngắn"),
  isDefault: z.boolean().optional(),
});

const F = ({ label, error, children }) => (
  <div className="space-y-1.5">
    {label && <Label className="text-sm font-medium">{label}</Label>}
    {children}
    {error && <p className="text-xs text-destructive">{error}</p>}
  </div>
);

const SelectField = ({ value, onChange, disabled, children, placeholder }) => (
  <select
    value={value}
    onChange={(e) => onChange(e.target.value)}
    disabled={disabled}
    className="w-full h-9 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 disabled:cursor-not-allowed"
  >
    <option value="">{placeholder}</option>
    {children}
  </select>
);

export function AddressForm({ defaultValues, onSubmit, onCancel, loading, user }) {
  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [wards,     setWards]     = useState([]);

  const [selectedProvince, setSelectedProvince] = useState(null);
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  const [selectedWard,     setSelectedWard]     = useState(null);

  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingWards,     setLoadingWards]     = useState(false);
  const [locationError,    setLocationError]    = useState("");

  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      detail:    defaultValues?.detail    || "",
      isDefault: defaultValues?.isDefault || false,
    },
  });

  // Load tỉnh/thành phố
  useEffect(() => {
    fetch(`${PROVINCES_API}/?depth=1`)
      .then(r => r.json())
      .then(data => setProvinces(Array.isArray(data) ? data : []))
      .catch(() => setProvinces([]));
  }, []);

  // Khôi phục khi edit — chờ provinces load
  useEffect(() => {
    if (defaultValues?.provinceId && provinces.length > 0) {
      handleProvinceChange(String(defaultValues.provinceId), false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provinces]);

  useEffect(() => {
    if (defaultValues?.districtId && districts.length > 0) {
      handleDistrictChange(String(defaultValues.districtId), false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [districts]);

  useEffect(() => {
    if (defaultValues?.wardCode && wards.length > 0) {
      const ward = wards.find(w => String(w.code) === String(defaultValues.wardCode));
      if (ward) setSelectedWard({ code: ward.code, name: ward.name });
    }
  }, [wards]);

  const handleProvinceChange = async (code, resetChildren = true) => {
    if (!code) { setSelectedProvince(null); setDistricts([]); setWards([]); return; }
    if (resetChildren) { setSelectedDistrict(null); setSelectedWard(null); setDistricts([]); setWards([]); }
    setLocationError("");
    setLoadingDistricts(true);
    try {
      const data = await fetch(`${PROVINCES_API}/p/${code}?depth=2`).then(r => r.json());
      setSelectedProvince({ code: data.code, name: data.name });
      setDistricts(data.districts || []);
    } catch { setDistricts([]); }
    finally { setLoadingDistricts(false); }
  };

  const handleDistrictChange = async (code, resetChildren = true) => {
    if (!code) { setSelectedDistrict(null); setWards([]); return; }
    if (resetChildren) { setSelectedWard(null); setWards([]); }
    setLocationError("");
    setLoadingWards(true);
    try {
      const data = await fetch(`${PROVINCES_API}/d/${code}?depth=2`).then(r => r.json());
      setSelectedDistrict({ code: data.code, name: data.name });
      setWards(data.wards || []);
    } catch { setWards([]); }
    finally { setLoadingWards(false); }
  };

  const handleWardChange = (code) => {
    if (!code) { setSelectedWard(null); return; }
    setLocationError("");
    const ward = wards.find(w => String(w.code) === code);
    if (ward) setSelectedWard({ code: ward.code, name: ward.name });
  };

  const handleFormSubmit = (data) => {
    if (!selectedProvince || !selectedDistrict || !selectedWard) {
      setLocationError("Vui lòng chọn đầy đủ Tỉnh / Quận / Phường");
      return;
    }
    onSubmit({
      ...data,
      fullName:   user?.displayName || defaultValues?.fullName || "",
      phone:      user?.phone       || defaultValues?.phone    || "",
      country:    "Việt Nam",
      province:   selectedProvince.name,
      district:   selectedDistrict.name,
      ward:       selectedWard.name,
      provinceId: selectedProvince.code,
      districtId: selectedDistrict.code,
      wardCode:   String(selectedWard.code),
    });
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">

      {/* Thông tin người nhận */}
      {(user?.displayName || user?.phone) && (
        <div className="bg-muted/40 rounded-md px-3 py-2.5 text-sm text-muted-foreground border border-border">
          <span className="font-medium text-foreground">Người nhận: </span>
          {user.displayName}
          {user.phone && <span className="ml-2 text-slate-500">— {user.phone}</span>}
          <p className="text-[11px] mt-0.5 text-muted-foreground/70">
            Thông tin được lấy từ hồ sơ tài khoản của bạn
          </p>
        </div>
      )}

      {/* Tỉnh / Thành phố */}
      <F label="Tỉnh / Thành phố *">
        <SelectField
          value={selectedProvince ? String(selectedProvince.code) : ""}
          onChange={handleProvinceChange}
          placeholder="Chọn tỉnh / thành phố"
        >
          {provinces.map(p => (
            <option key={p.code} value={String(p.code)}>{p.name}</option>
          ))}
        </SelectField>
      </F>

      <div className="grid grid-cols-2 gap-3">
        <F label="Quận / Huyện *">
          <SelectField
            value={selectedDistrict ? String(selectedDistrict.code) : ""}
            onChange={handleDistrictChange}
            disabled={!selectedProvince || loadingDistricts}
            placeholder={loadingDistricts ? "Đang tải..." : "Chọn quận / huyện"}
          >
            {districts.map(d => (
              <option key={d.code} value={String(d.code)}>{d.name}</option>
            ))}
          </SelectField>
        </F>

        <F label="Phường / Xã *">
          <SelectField
            value={selectedWard ? String(selectedWard.code) : ""}
            onChange={handleWardChange}
            disabled={!selectedDistrict || loadingWards}
            placeholder={loadingWards ? "Đang tải..." : "Chọn phường / xã"}
          >
            {wards.map(w => (
              <option key={w.code} value={String(w.code)}>{w.name}</option>
            ))}
          </SelectField>
        </F>
      </div>

      {locationError && <p className="text-xs text-destructive">{locationError}</p>}

      <F label="Số nhà, tên đường *" error={errors.detail?.message}>
        <Input placeholder="123 Đường Lê Lợi" {...register("detail")} />
      </F>

      {/* Preview */}
      {selectedProvince && selectedDistrict && selectedWard && (
        <div className="bg-muted/50 rounded-md p-3 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Địa chỉ: </span>
          {watch("detail") && `${watch("detail")}, `}
          {selectedWard.name}, {selectedDistrict.name}, {selectedProvince.name}, Việt Nam
        </div>
      )}

      <label className="flex items-center gap-2 cursor-pointer text-sm select-none">
        <input type="checkbox" className="rounded" {...register("isDefault")} />
        Đặt làm địa chỉ mặc định
      </label>

      <div className="flex gap-2 pt-1">
        {onCancel && (
          <Button type="button" variant="outline" className="flex-1" onClick={onCancel}>
            Huỷ
          </Button>
        )}
        <Button type="submit" className="flex-1" disabled={loading}>
          {loading ? "Đang lưu..." : "Lưu địa chỉ"}
        </Button>
      </div>
    </form>
  );
}
