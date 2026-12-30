import * as React from "react";
import { cn } from "@/lib/utils";

export function Avatar({
  name,
  className,
  tone = "emerald",
}: {
  name: string;
  className?: string;
  tone?: "emerald" | "mint" | "white" | "slate";
}) {
  const tones = {
    emerald: "bg-emerald-100 text-emerald-800",
    mint: "bg-brand-mint/70 text-brand-deeper",
    white: "bg-white/10 text-white ring-1 ring-white/15",
    slate: "bg-slate-100 text-slate-700",
  };
  return (
    <span
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tracking-wide",
        tones[tone],
        className,
      )}
      aria-hidden
    >
      {name}
    </span>
  );
}
