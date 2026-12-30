import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function PageHero({
  eyebrow,
  title,
  description,
  crumbs,
  children,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: string;
  crumbs?: { href?: string; label: string }[];
  children?: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden border-b border-emerald-950/[0.06] bg-brand-cream">
      <div className="pointer-events-none absolute inset-0 bg-hero-glow" />
      <div className="pattern-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_80%_at_70%_20%,#000_20%,transparent_100%)]" />
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-mint/50 blur-3xl" />
      <div className="container-wide relative pb-14 pt-10 sm:pb-16 sm:pt-12">
        {crumbs && crumbs.length > 0 && (
          <nav aria-label="Хуудасны зам" className="mb-6 flex flex-wrap items-center gap-1.5 text-[12.5px] text-slate-500">
            <Link href="/" className="transition hover:text-emerald-700">Нүүр</Link>
            {crumbs.map((c) => (
              <span key={c.label} className="inline-flex items-center gap-1.5">
                <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                {c.href ? (
                  <Link href={c.href} className="transition hover:text-emerald-700">{c.label}</Link>
                ) : (
                  <span className="font-medium text-slate-700">{c.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <div className="max-w-3xl">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="mt-3 font-display text-[34px] font-extrabold leading-[1.1] tracking-tight text-brand-deeper sm:text-[46px]">
            {title}
          </h1>
          {description && <p className="mt-4 max-w-2xl text-[15.5px] leading-relaxed text-slate-600">{description}</p>}
        </div>
        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  );
}
