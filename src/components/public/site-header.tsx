"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Facebook, Mail, MapPin, Menu, Phone, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/constants";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Нүүр" },
  { href: "/about", label: "Бидний тухай" },
  { href: "/courses", label: "Сургалтууд" },
  { href: "/teachers", label: "Багш нар" },
  { href: "/news", label: "Мэдээ" },
  { href: "/gallery", label: "Цомог" },
  { href: "/contact", label: "Холбоо барих" },
];

export function SiteHeader({
  phone = SITE.phone,
  email = SITE.email,
  address = SITE.location,
}: {
  phone?: string;
  email?: string;
  address?: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40">
      {/* Utility bar */}
      <div className="hidden bg-brand-deeper text-emerald-50/80 md:block">
        <div className="container-wide flex h-9 items-center justify-between text-[12px]">
          <div className="flex items-center gap-5">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-brand-lime" /> {address}
            </span>
            <a href={SITE.phoneHref} className="inline-flex items-center gap-1.5 transition hover:text-white">
              <Phone className="h-3.5 w-3.5 text-brand-lime" /> {phone}
            </a>
            <a href={`mailto:${email}`} className="inline-flex items-center gap-1.5 transition hover:text-white">
              <Mail className="h-3.5 w-3.5 text-brand-lime" /> {email}
            </a>
          </div>
          <div className="flex items-center gap-5">
            <a href={SITE.facebook} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 transition hover:text-white">
              <Facebook className="h-3.5 w-3.5" /> Facebook
            </a>
            <Link href="/auth/login" className="inline-flex items-center gap-1 font-semibold text-brand-mint transition hover:text-white">
              Системд нэвтрэх <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Main bar */}
      <div
        className={cn(
          "border-b border-emerald-950/[0.06] bg-white/90 backdrop-blur-xl transition-all duration-300",
          scrolled ? "shadow-nav" : "shadow-none",
        )}
      >
        <div className="container-wide flex h-[72px] items-center justify-between gap-6">
          <Logo priority className="h-9 md:h-10" />

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Үндсэн цэс">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative rounded-full px-3.5 py-2 text-[14px] font-medium transition-colors",
                  isActive(item.href)
                    ? "bg-emerald-50 font-semibold text-brand-dark"
                    : "text-slate-600 hover:bg-slate-50 hover:text-brand-deeper",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link href="/apply" className="hidden sm:inline-flex">
              <Button variant="primary" size="md" className="h-10 rounded-full px-5 text-[13.5px]">
                Бүртгүүлэх <ArrowUpRight className="h-4 w-4" />
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-50 lg:hidden"
              aria-label={open ? "Цэс хаах" : "Цэс нээх"}
              aria-expanded={open}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="fixed inset-0 top-0 z-50 flex flex-col bg-brand-deeper text-white lg:hidden">
          <div className="container-wide flex h-[76px] items-center justify-between">
            <div className="rounded-xl bg-white px-3 py-2">
              <Logo className="h-8" href={null} />
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 text-white"
              aria-label="Цэс хаах"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <nav className="container-wide flex flex-1 flex-col justify-center gap-1 overflow-y-auto py-6" aria-label="Мобайл цэс">
            {NAV.map((item, i) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between rounded-2xl px-4 py-3.5 font-display text-2xl font-bold tracking-tight transition",
                  isActive(item.href) ? "bg-white/10 text-brand-lime" : "text-white hover:bg-white/5",
                )}
                style={{ animationDelay: `${i * 40}ms` }}
              >
                {item.label}
                <ArrowUpRight className="h-5 w-5 opacity-50" />
              </Link>
            ))}
          </nav>
          <div className="container-wide space-y-3 border-t border-white/10 py-6">
            <Link href="/apply" className="block">
              <Button variant="lime" size="lg" className="w-full">
                Сургалтад бүртгүүлэх <ArrowUpRight className="h-4 w-4" />
              </Button>
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-emerald-100/70">
              <a href={SITE.phoneHref} className="font-semibold text-white">{phone}</a>
              <Link href="/auth/login" className="text-brand-mint">Системд нэвтрэх →</Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
