import type { ReactNode } from "react";

type BadgeVariant = "brand" | "violet" | "success" | "warning" | "danger" | "neutral";

const variantStyles: Record<BadgeVariant, string> = {
  brand: "bg-indigo-50 text-[#4338CA] border-indigo-200",
  violet: "bg-violet-50 text-[#7C3AED] border-violet-200",
  success: "bg-emerald-50 text-[#16A34A] border-emerald-200",
  warning: "bg-amber-50 text-amber-700 border-amber-200",
  danger: "bg-red-50 text-[#DC2626] border-red-200",
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
};

export function Badge({
  variant = "neutral",
  children,
  className = "",
}: {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
