import type { ReactNode } from "react";
import { motion } from "framer-motion";

interface DashboardStatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  accent?: "indigo" | "violet" | "emerald" | "amber" | "rose";
}

const accentBg = {
  indigo: "bg-indigo-50 text-[#4338CA]",
  violet: "bg-violet-50 text-[#7C3AED]",
  emerald: "bg-emerald-50 text-[#16A34A]",
  amber: "bg-amber-50 text-[#F59E0B]",
  rose: "bg-red-50 text-[#DC2626]",
};

export function DashboardStatCard({
  title,
  value,
  subtitle,
  icon,
  accent = "indigo",
}: DashboardStatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs hover:shadow-sm transition-shadow"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            {title}
          </p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#172033]">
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
    </motion.div>
  );
}
