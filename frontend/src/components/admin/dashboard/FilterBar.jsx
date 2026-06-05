import { PERIODS } from "./dashboardUtils";

export function FilterBar({ period, onPeriod, customFrom, customTo, onFrom, onTo, compact, periods }) {
  const items = periods ?? PERIODS;
  return (
    <div className={`flex items-center gap-2 flex-wrap ${compact ? "text-xs" : ""}`}>
      <div className="flex rounded-xl border border-border/70 overflow-hidden shadow-soft">
        {items.map((p) => (
          <button
            key={p.value}
            onClick={() => onPeriod(p.value)}
            className={`px-3 py-1.5 ${compact ? "text-xs" : "text-sm"} transition-colors cursor-pointer whitespace-nowrap font-medium
              ${period === p.value
                ? "bg-primary text-primary-foreground"
                : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      {period === "custom" && (
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={customFrom}
            onChange={(e) => onFrom(e.target.value)}
            className="text-sm border border-border/70 rounded-lg px-2 py-1.5 bg-background focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
          <span className="text-muted-foreground">→</span>
          <input
            type="date"
            value={customTo}
            onChange={(e) => onTo(e.target.value)}
            className="text-sm border border-border/70 rounded-lg px-2 py-1.5 bg-background focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
      )}
    </div>
  );
}
