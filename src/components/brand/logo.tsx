import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  href = "/",
  priority = false,
}: {
  className?: string;
  href?: string | null;
  priority?: boolean;
}) {
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/logo.png"
      alt="ЗӨВ ОФФИС — ZUV OFFICE EDUCATION CENTER"
      width={1652}
      height={458}
      className={cn("h-10 w-auto object-contain", className)}
      loading={priority ? "eager" : "lazy"}
    />
  );
  if (!href) return img;
  return (
    <Link href={href} className="inline-flex shrink-0 items-center" aria-label="ЗӨВ ОФФИС нүүр хуудас">
      {img}
    </Link>
  );
}

export function LogoMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/logo-mark.png"
      alt=""
      width={628}
      height={458}
      className={cn("h-10 w-auto object-contain", className)}
      aria-hidden
    />
  );
}

export function Wordmark({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <span className="flex flex-col leading-none">
      <span
        className={cn(
          "font-display font-extrabold tracking-tight",
          compact ? "text-[15px]" : "text-lg",
          light ? "text-white" : "text-brand-deeper",
        )}
      >
        ЗӨВ ОФФИС
      </span>
      <span
        className={cn(
          "mt-1 font-semibold uppercase tracking-[0.18em]",
          compact ? "text-[8px]" : "text-[9px]",
          light ? "text-brand-mint" : "text-emerald-700",
        )}
      >
        Education Center
      </span>
    </span>
  );
}
