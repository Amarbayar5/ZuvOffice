import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  dark = false,
  action,
  className,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: string;
  align?: "left" | "center";
  dark?: boolean;
  action?: { href: string; label: string };
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-5 md:flex-row md:items-end md:justify-between",
        align === "center" && "md:flex-col md:items-center md:text-center",
        className,
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow && <p className={dark ? "eyebrow-light" : "eyebrow"}>{eyebrow}</p>}
        <h2
          className={cn(
            "mt-3 font-display text-[30px] font-extrabold leading-[1.12] tracking-tight sm:text-[38px] lg:text-[44px]",
            dark ? "text-white" : "text-brand-deeper",
          )}
        >
          {title}
        </h2>
        {description && (
          <p className={cn("mt-4 text-[15px] leading-relaxed", dark ? "text-emerald-50/65" : "text-slate-500")}>
            {description}
          </p>
        )}
      </div>
      {action && (
        <Link
          href={action.href}
          className={cn(
            "group inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-[13.5px] font-semibold transition",
            dark
              ? "border-white/15 text-white hover:border-brand-lime hover:text-brand-lime"
              : "border-emerald-900/15 text-brand-dark hover:border-emerald-700/40 hover:bg-emerald-50",
          )}
        >
          {action.label}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}
