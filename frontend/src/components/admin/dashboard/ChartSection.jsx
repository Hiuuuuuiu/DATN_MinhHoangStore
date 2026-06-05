import { useState, useEffect, useCallback } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line,
} from "recharts";
import { BarChart2 } from "lucide-react";
import { orderService } from "@/services/orderService";
import { FilterBar } from "./FilterBar";
import { fmt, fmtShort, today, PERIODS, periodToParams } from "./dashboardUtils";

export function ChartSection({ onBarClick }) {
  const [chartPeriod, setChartPeriod] = useState("30d");
  const [chartFrom,   setChartFrom]   = useState(today());
  const [chartTo,     setChartTo]     = useState(today());
  const [daily,       setDaily]       = useState([]);
  const [loading,     setLoading]     = useState(false);

  const fetchChart = useCallback(async () => {
    setLoading(true);
    try {
      const res = await orderService.getRevenue(periodToParams(chartPeriod, chartFrom, chartTo));
      setDaily(res.daily || []);
    } catch {}
    finally { setLoading(false); }
  }, [chartPeriod, chartFrom, chartTo]);

  useEffect(() => { fetchChart(); }, [fetchChart]);

  const CHART_PERIODS = PERIODS.filter((p) => p.value !== "today");

  // Kiểm tra data đang group theo tháng (YYYY-MM) hay theo ngày (YYYY-MM-DD)
  const isMonthly = daily.length > 0 && /^\d{4}-\d{2}$/.test(daily[0]?.date);

  const tickFormatter = (d) => {
    if (isMonthly) {
      // "2026-05" → "T5/2026"
      const [y, m] = d.split("-");
      return `T${parseInt(m)}/${y}`;
    }
    // "2026-05-23" → "23/05"
    const parts = d.split("-");
    return parts.length === 3 ? `${parts[2]}/${parts[1]}` : d;
  };

  const labelFormatter = (l) => {
    if (isMonthly) {
      const [y, m] = l.split("-");
      return `Tháng ${parseInt(m)}/${y}`;
    }
    return `Ngày ${l}`;
  };

  return (
    <div className="rounded-2xl border border-border/40 shadow-glow p-5">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
        <div>
          <p className="font-semibold">Biểu đồ doanh thu</p>
          <p className="text-xs text-muted-foreground mt-0.5">Click vào cột để xem chi tiết đơn hàng ngày đó</p>
        </div>
        <FilterBar
          periods={CHART_PERIODS}
          period={chartPeriod} onPeriod={setChartPeriod}
          customFrom={chartFrom} customTo={chartTo}
          onFrom={setChartFrom} onTo={setChartTo}
          compact
        />
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center">
          <div className="size-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : daily.length === 0 ? (
        <div className="h-64 flex flex-col items-center justify-center text-muted-foreground gap-2">
          <BarChart2 className="size-8 opacity-30" />
          <p className="text-sm">Không có dữ liệu trong khoảng này</p>
        </div>
      ) : (
        <div className="space-y-5">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart
              data={daily}
              onClick={onBarClick}
              style={{ cursor: "pointer" }}
              margin={{ top: 4, right: 4, bottom: 0, left: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                tickFormatter={tickFormatter}
                axisLine={false} tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                tickFormatter={fmtShort} axisLine={false} tickLine={false} width={60}
              />
              <Tooltip
                formatter={(v) => [fmt(v), "Doanh thu"]}
                labelFormatter={labelFormatter}
                contentStyle={{ fontSize: 12, borderRadius: 10, border: "1px solid hsl(var(--border))", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}
                cursor={{ fill: "hsl(var(--muted))", radius: 4 }}
              />
              <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[5, 5, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>

          <div className="pt-4 border-t border-border/40">
            <p className="text-xs text-muted-foreground font-medium mb-3">Số đơn theo {isMonthly ? "tháng" : "ngày"}</p>
            <ResponsiveContainer width="100%" height={110}>
              <LineChart data={daily} margin={{ top: 4, right: 4, bottom: 0, left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  tickFormatter={tickFormatter}
                  axisLine={false} tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false} tickLine={false} width={30}
                />
                <Tooltip
                  formatter={(v) => [v, "Đơn hàng"]}
                  labelFormatter={labelFormatter}
                  contentStyle={{ fontSize: 12, borderRadius: 10, border: "1px solid hsl(var(--border))" }}
                />
                <Line type="monotone" dataKey="orders" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}