import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "emerald",
  trend,
  href,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: "emerald" | "lime" | "sky" | "amber" | "violet" | "rose" | "dark";
  trend?: { value: string; up?: boolean; good?: boolean };
  href?: string;
}) {
  const tones = {
    emerald: "bg-emerald-50 text-emerald-700",
    lime: "bg-lime-100 text-lime-800",
    sky: "bg-sky-50 text-sky-700",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-violet-50 text-violet-700",
    rose: "bg-rose-50 text-rose-700",
    dark: "bg-brand-deeper text-brand-lime",
  };
  const inner = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[12px] font-medium text-slate-500">{label}</p>
        <p className="mt-1.5 font-display text-[26px] font-extrabold leading-none tracking-tight text-brand-deeper">{value}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {trend && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold",
                trend.good === false ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-700",
              )}
            >
              {trend.up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {trend.value}
            </span>
          )}
          {hint && <span className="text-[11.5px] text-slate-400">{hint}</span>}
        </div>
      </div>
      <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl", tones[tone])}>
        <Icon className="h-5 w-5" />
      </span>
    </div>
  );
  if (href) {
    return (
      <Link href={href} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:-translate-y-0.5 hover:shadow-soft">
        {inner}
      </Link>
    );
  }
  return <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">{inner}</div>;
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("min-w-0 rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-0 pt-5 sm:px-6 sm:pt-5">
        <div className="min-w-0">
          <h2 className="font-display text-[16px] font-bold text-brand-deeper">{title}</h2>
          {description && <p className="mt-0.5 text-[12.5px] text-slate-500">{description}</p>}
        </div>
        {action}
      </div>
      <div className={cn("p-5 sm:p-6", bodyClassName)}>{children}</div>
    </section>
  );
}

export function MiniBar({ value, tone = "emerald" }: { value: number; tone?: "emerald" | "amber" | "rose" | "sky" }) {
  const tones = { emerald: "bg-emerald-500", amber: "bg-amber-500", rose: "bg-rose-500", sky: "bg-sky-500" };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={cn("h-full rounded-full transition-all", tones[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  basePath,
  params = {},
}: {
  page: number;
  totalPages: number;
  basePath: string;
  params?: Record<string, string | undefined>;
}) {
  if (totalPages <= 1) return null;
  const url = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
    if (p > 1) q.set("page", String(p));
    const qs = q.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1,
  );
  let prev = 0;
  return (
    <nav className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[13px]" aria-label="Хуудаслалт">
      <p className="text-slate-500">Хуудас {page} / {totalPages}</p>
      <div className="flex items-center gap-1">
        {page > 1 && (
          <Link href={url(page - 1)} className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-3 font-medium text-slate-600 hover:bg-slate-50">
            Өмнөх
          </Link>
        )}
        {pages.map((p) => {
          const gap = prev && p - prev > 1;
          prev = p;
          return (
            <span key={p} className="inline-flex items-center gap-1">
              {gap && <span className="px-1 text-slate-400">…</span>}
              <Link
                href={url(p)}
                aria-current={p === page ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[12.5px] font-semibold transition",
                  p === page ? "bg-brand-dark text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50",
                )}
              >
                {p}
              </Link>
            </span>
          );
        })}
        {page < totalPages && (
          <Link href={url(page + 1)} className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-3 font-medium text-slate-600 hover:bg-slate-50">
            Дараах
          </Link>
        )}
      </div>
    </nav>
  );
}
