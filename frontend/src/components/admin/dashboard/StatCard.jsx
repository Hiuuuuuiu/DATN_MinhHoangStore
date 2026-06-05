import { ChevronRight } from "lucide-react";

export function StatCard({ label, value, sub, icon: Icon, accent, onClick, loading }) {
  return (
    <div
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl border border-border/50 p-5 transition-all duration-200 shadow-glow
        ${onClick ? "cursor-pointer hover:translate-y-[1px] hover:shadow-glow active:scale-[0.98] group" : ""}`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className={`size-9 rounded-xl flex items-center justify-center ${accent}`}>
          <Icon className="size-4 text-white" />
        </div>
        {onClick && (
          <ChevronRight className="size-4 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
        )}
      </div>
      <p className="text-xs text-muted-foreground mb-1 font-medium uppercase tracking-wide">{label}</p>
      {loading
        ? <div className="h-8 w-24 bg-muted animate-pulse rounded-lg" />
        : <p className="text-2xl font-bold tracking-tight">{value}</p>
      }
      {sub && !loading && <p className="text-xs text-muted-foreground mt-1.5">{sub}</p>}
    </div>
  );
}
