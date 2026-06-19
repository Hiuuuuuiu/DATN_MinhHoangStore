import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { fmt } from "./dashboardUtils";

// Bảng màu cố định cho các brand
const COLORS = [
  "#6366f1", // indigo
  "#f59e0b", // amber
  "#10b981", // emerald
  "#ef4444", // red
  "#3b82f6", // blue
  "#ec4899", // pink
  "#8b5cf6", // violet
  "#14b8a6", // teal
  "#f97316", // orange
  "#84cc16", // lime
];

export { COLORS as BRAND_COLORS };

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  return (
    <div className="bg-background border border-border/60 rounded-xl px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold mb-1">{d.name}</p>
      <p>Doanh thu: <span className="font-bold text-primary">{fmt(d.value)}</span></p>
      <p className="text-muted-foreground">
        {d.payload.qty?.toLocaleString("vi-VN")} sản phẩm · {d.payload.pct}%
      </p>
      <p className="text-primary/70 mt-1 text-[10px]">Click để xem chi tiết →</p>
    </div>
  );
};

const renderCustomLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, pct }) => {
  if (pct < 4) return null;
  const RADIAN = Math.PI / 180;
  const r = innerRadius + (outerRadius - innerRadius) * 0.55;
  const x = cx + r * Math.cos(-midAngle * RADIAN);
  const y = cy + r * Math.sin(-midAngle * RADIAN);
  return (
    <text
      x={x} y={y}
      fill="white"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={10}
      fontWeight={600}
    >
      {pct}%
    </text>
  );
};

export function BrandPieChart({ data = [], loading, onBrandClick }) {
  const total = data.reduce((s, d) => s + d.revenue, 0) || 1;
  const chartData = data.map((d) => ({
    ...d,
    name: d.name,
    pct: Math.round((d.revenue / total) * 100),
  }));

  const handleClick = (cellData) => {
    if (!onBrandClick || !cellData) return;
    // cellData từ Pie onClick có dạng { name, value, payload, ... }
    const brand = cellData?.activePayload?.[0]?.payload ?? cellData;
    onBrandClick(brand);
  };

  return (
    <div className="rounded-2xl border border-border/40 bg-background p-5">
      <div className="flex items-start justify-between mb-1">
        <div>
          <p className="font-semibold text-sm">Doanh thu theo thương hiệu</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Tỷ trọng doanh thu từng brand trong kỳ
            {onBrandClick && (
              <span className="ml-1 text-primary/70">· Click vào để xem chi tiết</span>
            )}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center">
          <div className="size-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : chartData.length === 0 ? (
        <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">
          Chưa có dữ liệu
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={100}
              dataKey="revenue"
              nameKey="name"
              labelLine={false}
              label={renderCustomLabel}
              paddingAngle={2}
              onClick={handleClick}
              style={onBrandClick ? { cursor: "pointer" } : undefined}
            >
              {chartData.map((entry, i) => (
                <Cell
                  key={i}
                  fill={COLORS[i % COLORS.length]}
                  stroke="transparent"
                  className={onBrandClick ? "transition-opacity hover:opacity-80" : ""}
                  data-brand-index={i}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <Legend
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: 11, paddingTop: 8, cursor: onBrandClick ? "pointer" : "default" }}
              onClick={(legendItem) => {
                if (!onBrandClick) return;
                const brand = chartData.find((d) => d.name === legendItem.value);
                if (brand) onBrandClick(brand);
              }}
              formatter={(value, entry) => (
                <span className="text-foreground">
                  {value}
                  <span className="text-muted-foreground ml-1">
                    ({entry.payload.pct}%)
                  </span>
                </span>
              )}
            />
          </PieChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
