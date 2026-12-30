import Link from "next/link";
import { ArrowUpRight, Facebook, Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { SITE } from "@/lib/constants";

const COLUMNS = [
  {
    title: "Байгууллага",
    links: [
      { href: "/about", label: "Бидний тухай" },
      { href: "/teachers", label: "Багш нар" },
      { href: "/news", label: "Мэдээ" },
      { href: "/gallery", label: "Зургийн цомог" },
      { href: "/contact", label: "Холбоо барих" },
    ],
  },
  {
    title: "Сургалтууд",
    links: [
      { href: "/courses", label: "Бүх сургалт" },
      { href: "/programs", label: "Хөтөлбөрүүд" },
      { href: "/courses?category=Хэлний+сургалт", label: "Хэлний сургалт" },
      { href: "/courses?category=Математик", label: "Математик" },
      { href: "/courses?category=Технологи", label: "Программчлал" },
    ],
  },
  {
    title: "Хэрэглэгчдэд",
    links: [
      { href: "/apply", label: "Сургалтад бүртгүүлэх" },
      { href: "/auth/login", label: "Системд нэвтрэх" },
      { href: "/privacy", label: "Нууцлалын бодлого" },
      { href: "/cookies", label: "Cookie бодлого" },
      { href: "/contact", label: "Тусламж" },
    ],
  },
];

export function SiteFooter({
  phone = SITE.phone,
  email = SITE.email,
  address = SITE.locationFull,
  slogan = SITE.slogan,
}: {
  phone?: string;
  email?: string;
  address?: string;
  slogan?: string;
}) {
  return (
    <footer className="relative overflow-hidden bg-brand-deeper text-emerald-50/75">
      <div className="pattern-dots-light pointer-events-none absolute inset-0 opacity-25" />
      <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 left-1/3 h-96 w-96 rounded-full bg-brand-lime/[0.06] blur-3xl" />

      <div className="container-wide relative pt-16">
        <div className="grid gap-12 lg:grid-cols-[1.25fr_2fr]">
          <div>
            <div className="inline-flex rounded-2xl bg-white px-4 py-3 shadow-lg">
              <Logo className="h-9" href="/" />
            </div>
            <p className="mt-5 max-w-sm text-[14px] leading-relaxed text-emerald-50/65">{slogan}</p>
            <div className="mt-6 space-y-2.5 text-[13.5px]">
              <a href={`tel:${phone.replace(/\s/g, "")}`} className="flex items-center gap-2.5 transition hover:text-white">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] text-brand-lime"><Phone className="h-3.5 w-3.5" /></span>
                {phone}
              </a>
              <a href={`mailto:${email}`} className="flex items-center gap-2.5 transition hover:text-white">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] text-brand-lime"><Mail className="h-3.5 w-3.5" /></span>
                {email}
              </a>
              <p className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] text-brand-lime"><MapPin className="h-3.5 w-3.5" /></span>
                {address}
              </p>
            </div>
            <div className="mt-6 flex gap-2.5">
              <a
                href={SITE.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-[13px] font-medium text-white transition hover:bg-white/10"
              >
                <Facebook className="h-4 w-4" /> ZUV Office
              </a>
              <Link
                href="/apply"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-lime px-3.5 text-[13px] font-bold text-brand-deeper transition hover:bg-[#c9e75b]"
              >
                Бүртгүүлэх <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <h4 className="text-[12px] font-bold uppercase tracking-[0.16em] text-brand-mint">{col.title}</h4>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link href={l.href} className="text-[13.5px] text-emerald-50/65 transition hover:text-white">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-white/10 py-7 text-[12.5px] text-emerald-50/45 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} ЗӨВ ОФФИС боловсролын төв. Бүх эрх хуулиар хамгаалагдсан.</p>
          <div className="flex flex-wrap gap-5">
            <Link href="/privacy" className="transition hover:text-white">Нууцлалын бодлого</Link>
            <Link href="/cookies" className="transition hover:text-white">Cookie бодлого</Link>
            <Link href="/auth/login" className="transition hover:text-white">Ажилтны нэвтрэх</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
