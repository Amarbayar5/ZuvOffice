import { BookOpen, Code2, Languages, PenLine, Sigma, Target, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Theme = {
  icon: LucideIcon;
  gradient: string;
  soft: string;
  label: string;
  glyph: string;
};

export function courseTheme(category: string): Theme {
  const c = (category || "").toLowerCase();
  if (c.includes("хэл") || c.includes("english") || c.includes("ielts")) {
    return {
      icon: Languages,
      gradient: "from-[#063E30] via-[#0B5A45] to-[#1E9A78]",
      soft: "bg-emerald-50 text-emerald-700",
      label: category,
      glyph: "Aa",
    };
  }
  if (c.includes("математ")) {
    return {
      icon: Sigma,
      gradient: "from-[#0A3F34] via-[#0F6B53] to-[#3FA584]",
      soft: "bg-teal-50 text-teal-700",
      label: category,
      glyph: "∑",
    };
  }
  if (c.includes("технолог") || c.includes("программ")) {
    return {
      icon: Code2,
      gradient: "from-[#032B21] via-[#064E3B] to-[#0F766E]",
      soft: "bg-cyan-50 text-cyan-700",
      label: category,
      glyph: "</>",
    };
  }
  if (c.includes("хүмүүн") || c.includes("монгол")) {
    return {
      icon: PenLine,
      gradient: "from-[#1F3D34] via-[#3B6A58] to-[#7FA893]",
      soft: "bg-amber-50 text-amber-700",
      label: category,
      glyph: "Aa",
    };
  }
  if (c.includes("эеш")) {
    return {
      icon: Target,
      gradient: "from-[#073B2E] via-[#0E6049] to-[#5FA86A]",
      soft: "bg-lime-50 text-lime-800",
      label: category,
      glyph: "✓",
    };
  }
  return {
    icon: BookOpen,
    gradient: "from-[#123C35] via-[#1F5F4E] to-[#4F9B83]",
    soft: "bg-slate-50 text-slate-700",
    label: category || "Сургалт",
    glyph: "★",
  };
}

export function CourseCover({
  category,
  className,
  compact = false,
}: {
  category: string;
  className?: string;
  compact?: boolean;
}) {
  const theme = courseTheme(category);
  const Icon = theme.icon;
  return (
    <div
      className={cn(
        "relative isolate overflow-hidden bg-gradient-to-br text-white",
        theme.gradient,
        compact ? "h-28" : "h-44 sm:h-48",
        className,
      )}
    >
      <div className="pattern-dots-light absolute inset-0 opacity-40" />
      <div className="absolute -right-10 -top-14 h-44 w-44 rounded-full border border-white/15" />
      <div className="absolute -right-2 -top-6 h-32 w-32 rounded-full border border-white/10" />
      <div className="absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-white/[0.06]" />
      <span className="pointer-events-none absolute -bottom-5 right-4 select-none font-display text-[92px] font-extrabold leading-none tracking-tighter text-white/[0.09]">
        {theme.glyph}
      </span>
      <div className={cn("relative flex h-full flex-col justify-between", compact ? "p-4" : "p-5")}>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/90 backdrop-blur">
            {theme.label}
          </span>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15 backdrop-blur">
            <Icon className="h-4 w-4" />
          </span>
        </div>
        {!compact && (
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">
            <span className="h-1 w-1 rounded-full bg-brand-lime" /> ZUV OFFICE
          </div>
        )}
      </div>
    </div>
  );
}
