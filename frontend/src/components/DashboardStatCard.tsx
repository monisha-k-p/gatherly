import type { ReactNode } from "react";

interface DashboardStatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  accent?: "indigo" | "emerald" | "amber" | "rose";
}

const accentBg = {
  indigo: "bg-indigo-50 text-[#4F46E5]",
  emerald: "bg-emerald-50 text-[#10B981]",
  amber: "bg-amber-50 text-[#F59E0B]",
  rose: "bg-red-50 text-[#EF4444]",
};

export function DashboardStatCard({
  title,
  value,
  subtitle,
  icon,
  accent = "indigo",
}: DashboardStatCardProps) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            {title}
          </p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#0F172A]">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-[#64748B]">{subtitle}</p>
          )}
        </div>
        <div
          className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${accentBg[accent]}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}
