import Link from "next/link";
import { ArrowLeft, CheckCircle2, Facebook, Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { SITE } from "@/lib/constants";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[1.06fr_0.94fr]">
      <div className="flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:px-14 xl:px-20">
        <div className="flex items-center justify-between">
          <Logo priority className="h-9 sm:h-10" />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Нүүр хуудас
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[430px]">{children}</div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>© {new Date().getFullYear()} ЗӨВ ОФФИС. Бүх эрх хуулиар хамгаалагдсан.</span>
          <div className="flex gap-4">
            <Link href="/privacy" className="hover:text-emerald-700">Нууцлал</Link>
            <Link href="/cookies" className="hover:text-emerald-700">Cookie</Link>
          </div>
        </div>
      </div>

      <aside className="relative hidden overflow-hidden bg-brand-deeper p-10 text-white lg:flex lg:flex-col xl:p-14">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_85%_10%,rgba(52,211,153,0.28)_0%,transparent_60%),radial-gradient(50%_50%_at_10%_90%,rgba(215,241,113,0.16)_0%,transparent_60%)]" />
        <div className="pattern-dots-light pointer-events-none absolute inset-0 opacity-40" />
        <div className="pointer-events-none absolute -right-24 top-1/3 h-80 w-80 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-10 top-[38%] h-56 w-56 rounded-full border border-white/10" />

        <div className="relative flex items-center gap-2.5">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-mint backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-lime" />
            Education Management System
          </span>
        </div>

        <div className="relative mt-10 max-w-lg">
          <h2 className="font-display text-[34px] font-extrabold leading-[1.12] tracking-tight text-white xl:text-[42px]">
            Ирээдүйгээ{" "}
            <span className="relative inline-block text-brand-lime">
              зөв
              <svg className="absolute -bottom-1.5 left-0 h-2.5 w-full text-brand-lime/70" viewBox="0 0 120 12" fill="none" preserveAspectRatio="none" aria-hidden>
                <path d="M2 8.5C22 3 48 2.5 118 6.5" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
              </svg>
            </span>{" "}
            сонголтоор эхлүүл.
          </h2>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-emerald-50/75">{SITE.slogan}</p>
        </div>

        <div className="relative mt-10 flex-1">
          <div className="overflow-hidden rounded-[26px] border border-white/10 bg-white/[0.04] p-2 shadow-float backdrop-blur">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/cover.jpg" alt="ЗӨВ ОФФИС боловсролын төв" className="h-auto w-full rounded-[20px] object-cover" />
          </div>
          <div className="relative z-10 mx-auto -mt-7 w-[88%] rounded-2xl border border-white/10 bg-[#072f26]/95 p-4 shadow-float backdrop-blur">
            <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-brand-mint">Нэг платформ — дөрвөн орчин</p>
            <div className="grid grid-cols-2 gap-2.5 text-[12.5px] text-emerald-50/90">
              {["Нийтийн вэбсайт", "Админ удирдлага", "Багшийн портал", "Сурагчийн портал"].map((t) => (
                <span key={t} className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-lime" />
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="relative mt-10 flex flex-wrap gap-x-6 gap-y-2 text-[12.5px] text-emerald-100/65">
          <span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{SITE.phone}</span>
          <span className="inline-flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />{SITE.email}</span>
          <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{SITE.location}</span>
          <span className="inline-flex items-center gap-1.5"><Facebook className="h-3.5 w-3.5" />ZUV Office</span>
        </div>
      </aside>
    </div>
  );
}
