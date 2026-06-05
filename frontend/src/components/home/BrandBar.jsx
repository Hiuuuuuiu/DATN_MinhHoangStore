import { useEffect, useState } from "react";
import { brandService } from "@/services/brandService";
import { Link } from "react-router";

const BrandBar = () => {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    brandService
      .getAll({ limit: 30 })
      .then((data) => {
        const list = (data.brands || data || []).filter((b) => b.isActive);
        setBrands(list);
      })
      .catch(() => setBrands([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <section className="py-8">
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  if (brands.length === 0) return null;

  // Chia brands thành các hàng tối đa 5 brand/hàng
  const rows = [];
  for (let i = 0; i < brands.length; i += 5) {
    rows.push(brands.slice(i, i + 5));
  }

  return (
    <section className="py-8">
      <div className="flex flex-col gap-4">
        {rows.map((row, rowIdx) => (
          <div key={rowIdx} className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4">
            {row.map((brand) => (
              <Link
                key={brand._id}
                to={`/brands/${brand.slug}`}
                className="flex flex-col items-center justify-center gap-3 px-4 py-6 mt-10 rounded-[8px] border border-slate-100 bg-[rgba(23,23,23,0.05)] hover:border-violet-200/50 transition-all group cursor-pointer h-28"
              >
                <div className="h-14 flex items-center justify-center">
                  {brand.logoUrl ? (
                    <img
                      src={brand.logoUrl}
                      alt={brand.name}
                      className="h-14 w-auto max-w-[100px] object-contain grayscale group-hover:grayscale-0 transition-all duration-300"
                    />
                  ) : (
                    <span className="text-base font-bold text-slate-500 group-hover:text-violet-700 transition-colors text-center leading-tight">
                      {brand.name}
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400 font-semibold group-hover:text-slate-600 transition-colors truncate max-w-full px-1 text-center">
                  {brand.logoUrl ? brand.name : ""}
                </span>
              </Link>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
};

export default BrandBar;