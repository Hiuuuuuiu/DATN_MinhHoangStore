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
    </div>
  );
};

const renderCustomLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, pct }) => {
  if (pct < 4) return null; // skip labels quá nhỏ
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

export function BrandPieChart({ data = [], loading }) {
  // Tính phần trăm
  const total = data.reduce((s, d) => s + d.revenue, 0) || 1;
  const chartData = data.map((d) => ({
    ...d,
    name: d.name,
    pct: Math.round((d.revenue / total) * 100),
  }));

  return (
    <div className="rounded-2xl border border-border/40 bg-background p-5">
      <p className="font-semibold text-sm mb-1">Doanh thu theo thương hiệu</p>
      <p className="text-xs text-muted-foreground mb-4">Tỷ trọng doanh thu từng brand trong kỳ</p>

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
            >
              {chartData.map((_, i) => (
                <Cell
                  key={i}
                  fill={COLORS[i % COLORS.length]}
                  stroke="transparent"
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <Legend
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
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