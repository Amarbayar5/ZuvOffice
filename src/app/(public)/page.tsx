import Link from "next/link";
import { and, asc, count, desc, eq, isNull, sql } from "drizzle-orm";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Facebook,
  GraduationCap,
  HeartHandshake,
  Lightbulb,
  Mail,
  MapPin,
  MonitorSmartphone,
  Phone,
  Play,
  Quote,
  Send,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { getSettings, settingString } from "@/lib/settings";
import { formatDate, formatMnt } from "@/lib/format";
import { SITE } from "@/lib/constants";
import { shortName } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CourseCover } from "@/components/public/course-visual";
import { SectionHeading } from "@/components/public/section-heading";
import { FaqAccordion } from "@/components/public/faq";
import { GalleryGrid } from "@/components/public/gallery-grid";

const VALUES = [
  {
    icon: Users,
    title: "Хүүхэд төвтэй",
    text: "Сурагч бүрийн хурд, сонирхол, зорилгод тохирсон бага бүлгийн орчинд анхаарлыг төвлөрүүлдэг.",
  },
  {
    icon: Award,
    title: "Чанартай боловсрол",
    text: "Тодорхой зорилготой хөтөлбөр, тогтмол үнэлгээ, багшийн бодит сэтгэгдлээр суралцах үйл явцыг дэмждэг.",
  },
  {
    icon: HeartHandshake,
    title: "Итгэлцсэн хамтын ажиллагаа",
    text: "Эцэг эх, багш, сурагч нэг чиглэлд ажиллаж, нээлттэй харилцаа, хариуцлагатай хандлагыг бэхжүүлдэг.",
  },
];

const STEPS = [
  {
    n: "01",
    icon: Compass,
    title: "Танилцах",
    text: "Сурагчийн түвшин, сурах зорилго, сонирхлыг багштай хамт тодорхойлно.",
  },
  {
    n: "02",
    icon: CalendarDays,
    title: "Төлөвлөх",
    text: "Тохирсон хөтөлбөр, бүлэг, хичээлийн хуваарийг сонгож, зорилтоо тодорхойлно.",
  },
  {
    n: "03",
    icon: Lightbulb,
    title: "Суралцах",
    text: "Бага бүлэгт идэвхтэй оролцож, дадлага, хэлэлцүүлэг, төслөөр мэдлэгээ бататгана.",
  },
  {
    n: "04",
    icon: Target,
    title: "Үнэлэх",
    text: "Тогтмол үнэлгээ, багшийн сэтгэгдэл, эцэг эхтэй харилцаагаар ахицаа хэмжиж, чиглэлээ засна.",
  },
];

const BENEFITS = [
  "Англи хэлээр итгэлтэй харилцах, бодлоо тодорхой илэрхийлэх чадвар",
  "Асуудлыг задлан шинжилж, логикоор шийдвэрлэх сэтгэн бодол",
  "Өдөр тутмын тогтвортой сурах дадал, цаг зохицуулах чадвар",
  "Бага бүлгийн орчинд хамтран ажиллах, өөртөө итгэх итгэл",
];

const FAQ_JSONLD = {
  "@context": "https://schema.org",
  "@type": "EducationalOrganization",
  name: "ЗӨВ ОФФИС боловсролын төв",
  alternateName: "ZUV OFFICE EDUCATION CENTER",
  foundingDate: "2023",
  slogan: "Хүүхэд, залуусын ирээдүйн төлөө хамтдаа хичээцгээе.",
  telephone: "+976 8806 2134",
  email: "zuvoffice@gmail.com",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Цэцэрлэг",
    addressRegion: "Архангай",
    addressCountry: "MN",
  },
  sameAs: ["https://www.facebook.com/ZUVOffice"],
};

export default async function HomePage() {
  const db = await getDb();
  const settings = await getSettings();
  const phone = settingString(settings, "contact.phone", SITE.phone);
  const email = settingString(settings, "contact.email", SITE.email);
  const mapQuery = settingString(settings, "contact.mapQuery", "Tsetserleg, Arkhangai, Mongolia");

  const [courseRows, teacherRows, newsRows, galleryRows, courseCountRows, teacherCountRows, classCountRows] =
    await Promise.all([
      db
        .select({
          id: s.courses.id,
          slug: s.courses.slug,
          title: s.courses.title,
          summary: s.courses.summary,
          category: s.courses.category,
          targetAge: s.courses.targetAge,
          duration: s.courses.duration,
          scheduleText: s.courses.scheduleText,
          monthlyFee: s.courses.monthlyFee,
          teacherFirst: s.users.firstName,
          teacherLast: s.users.lastName,
        })
        .from(s.courses)
        .leftJoin(s.teachers, eq(s.courses.teacherId, s.teachers.id))
        .leftJoin(s.users, eq(s.teachers.userId, s.users.id))
        .where(and(eq(s.courses.status, "PUBLISHED"), isNull(s.courses.deletedAt)))
        .orderBy(desc(s.courses.isFeatured), asc(s.courses.createdAt))
        .limit(4),
      db
        .select({
          id: s.teachers.id,
          firstName: s.users.firstName,
          lastName: s.users.lastName,
          specialization: s.teachers.specialization,
          bio: s.teachers.bio,
        })
        .from(s.teachers)
        .innerJoin(s.users, eq(s.teachers.userId, s.users.id))
        .where(and(eq(s.teachers.isPublic, true), isNull(s.teachers.deletedAt), eq(s.users.status, "ACTIVE")))
        .orderBy(asc(s.teachers.createdAt))
        .limit(4),
      db
        .select({
          id: s.news.id,
          slug: s.news.slug,
          title: s.news.title,
          excerpt: s.news.excerpt,
          imageUrl: s.news.imageUrl,
          publishedAt: s.news.publishedAt,
          categoryName: s.newsCategories.name,
        })
        .from(s.news)
        .leftJoin(s.newsCategories, eq(s.news.categoryId, s.newsCategories.id))
        .where(eq(s.news.status, "PUBLISHED"))
        .orderBy(desc(s.news.isFeatured), desc(s.news.publishedAt))
        .limit(3),
      db
        .select()
        .from(s.galleryItems)
        .where(eq(s.galleryItems.isPublished, true))
        .orderBy(asc(s.galleryItems.sortOrder), desc(s.galleryItems.createdAt))
        .limit(4),
      db.select({ value: count() }).from(s.courses).where(and(eq(s.courses.status, "PUBLISHED"), isNull(s.courses.deletedAt))),
      db.select({ value: count() }).from(s.teachers).where(and(isNull(s.teachers.deletedAt), eq(s.teachers.isPublic, true))),
      db.select({ value: count() }).from(s.classes).where(and(eq(s.classes.status, "ACTIVE"), isNull(s.classes.deletedAt))),
    ]);

  const publishedCourses = courseCountRows[0]?.value ?? 0;
  const publicTeachers = teacherCountRows[0]?.value ?? 0;
  const activeClasses = classCountRows[0]?.value ?? 0;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSONLD) }} />

      {/* ───────────── HERO ───────────── */}
      <section className="relative overflow-hidden bg-brand-cream">
        <div className="pointer-events-none absolute inset-0 bg-hero-glow" />
        <div className="pattern-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_35%,#000_35%,transparent_100%)]" />
        <div className="pointer-events-none absolute -left-32 top-24 h-72 w-72 rounded-full bg-brand-mint/40 blur-3xl" />
        <div className="container-wide relative grid items-center gap-12 pb-20 pt-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10 lg:pb-28 lg:pt-16 xl:gap-16">
          <div className="relative z-10 animate-fade-up">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-900/10 bg-white/80 px-3.5 py-1.5 text-[12px] font-semibold text-emerald-800 shadow-sm backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                2023 оноос Цэцэрлэг суманд
              </span>
              <span className="hidden items-center gap-2 rounded-full border border-emerald-900/10 bg-white/60 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 sm:inline-flex">
                ZUV OFFICE EDUCATION CENTER
              </span>
            </div>

            <h1 className="mt-6 font-display text-[42px] font-extrabold leading-[1.06] tracking-[-0.035em] text-brand-deeper sm:text-[56px] lg:text-[62px] xl:text-[68px]">
              Ирээдүйгээ{" "}
              <span className="relative inline-block whitespace-nowrap">
                <span className="text-gradient">зөв</span>
                <svg className="absolute -bottom-1 left-0 h-3 w-full text-brand-lime sm:-bottom-2 sm:h-4" viewBox="0 0 160 18" fill="none" preserveAspectRatio="none" aria-hidden>
                  <path d="M4 12.5C36 4 82 3.5 156 9.5" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
                </svg>
              </span>{" "}
              сонголтоор
              <br className="hidden sm:block" /> эхлүүл.
            </h1>

            <p className="mt-6 max-w-xl text-[16px] font-medium leading-relaxed text-slate-600 sm:text-[17px]">
              {settingString(settings, "org.slogan", SITE.slogan)}
            </p>
            <p className="mt-2.5 max-w-lg text-[14.5px] leading-relaxed text-slate-500">
              Бага бүлгийн сургалт, туршлагатай багш нар, орчин үеийн сургалтын орчин — хүүхэд, залуус бүрийн
              хүсэл сонирхолд тохирсон нэг дороос.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/apply">
                <Button size="lg" className="h-[52px] rounded-2xl px-6 text-[15px] shadow-float">
                  Сургалтад бүртгүүлэх <ArrowUpRight className="h-4.5 w-4.5" />
                </Button>
              </Link>
              <Link href="/courses">
                <Button variant="outline" size="lg" className="h-[52px] rounded-2xl border-emerald-900/15 bg-white/70 px-5 text-[15px] backdrop-blur">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                    <Play className="ml-0.5 h-3 w-3 fill-current" />
                  </span>
                  Сургалтууд үзэх
                </Button>
              </Link>
            </div>

            <div className="mt-9 flex flex-wrap gap-x-7 gap-y-3 text-[13px] font-medium text-slate-500">
              {["Бага бүлгийн сургалт", "Хувь хүнд анхаарсан хандлага", "Цэцэрлэг сум"].map((t) => (
                <span key={t} className="inline-flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                  {t}
                </span>
              ))}
            </div>
          </div>

          {/* Hero visual */}
          <div className="relative mx-auto w-full max-w-[570px] animate-fade-up animation-delay-200">
            <div className="absolute -inset-8 rounded-[56px] bg-gradient-to-br from-brand-mint/70 via-white/30 to-brand-lime/40 blur-2xl" />
            <div className="relative rounded-[40px] bg-brand-deeper p-3 shadow-float">
              <div className="relative min-h-[478px] overflow-hidden rounded-[30px] bg-gradient-to-br from-[#0B5A45] via-[#073F32] to-[#04281F] p-6 sm:min-h-[510px] sm:p-7">
                <div className="pattern-dots-light absolute inset-0 opacity-35" />
                <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border border-white/10" />
                <div className="pointer-events-none absolute -right-6 -top-10 h-48 w-48 rounded-full border border-white/10" />
                <div className="pointer-events-none absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-emerald-400/10 blur-2xl" />

                <div className="relative flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-mint backdrop-blur">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-lime" /> Since 2023
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
                    <GraduationCap className="h-5 w-5 text-brand-lime" />
                  </span>
                </div>

                <div className="relative mt-6">
                  <h2 className="font-display text-[27px] font-extrabold leading-[1.15] tracking-tight text-white sm:text-[32px]">
                    Мэдлэг, дадлага,
                    <br />
                    <span className="text-brand-lime">итгэлтэй ирээдүй.</span>
                  </h2>
                  <p className="mt-2.5 max-w-xs text-[13px] leading-relaxed text-emerald-50/65">
                    Сурагч бүрийн хурдад тохирсон бага бүлгийн орчинд суралцаарай.
                  </p>
                </div>

                <div className="relative mt-6 overflow-hidden rounded-[24px] border border-white/15 bg-white p-1.5 shadow-float">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/cover.jpg"
                    alt="ZUV OFFICE Education Center — Хүүхэд, залуусын ирээдүйн төлөө хамтдаа хичээцгээе"
                    className="h-auto w-full rounded-[18px] object-cover"
                  />
                </div>

                <div className="relative mt-5 grid grid-cols-3 gap-2.5">
                  {[
                    { icon: BookOpen, label: "Бага бүлэг" },
                    { icon: Users, label: "Анхаарал" },
                    { icon: Target, label: "Тодорхой зорилго" },
                  ].map((f) => (
                    <div key={f.label} className="rounded-2xl border border-white/10 bg-white/[0.06] px-2.5 py-3 text-center backdrop-blur">
                      <f.icon className="mx-auto mb-1.5 h-4 w-4 text-brand-lime" />
                      <span className="text-[11.5px] font-medium text-emerald-50/85">{f.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Floating cards */}
            <div className="absolute -left-4 top-24 hidden animate-float items-center gap-3 rounded-2xl border border-emerald-950/[0.06] bg-white/95 px-4 py-3 shadow-float backdrop-blur sm:flex lg:-left-10">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-lime text-brand-deeper">
                <Sparkles className="h-4.5 w-4.5" />
              </span>
              <div>
                <p className="text-[12.5px] font-bold text-brand-deeper">Цэцэрлэг сум</p>
                <p className="text-[11px] text-slate-500">Архангай аймаг</p>
              </div>
            </div>

            <div className="absolute -bottom-5 -left-2 hidden items-center gap-3 rounded-2xl border border-emerald-950/[0.06] bg-white/95 px-4 py-3.5 shadow-float backdrop-blur sm:flex lg:-left-8">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <MonitorSmartphone className="h-4.5 w-4.5" />
              </span>
              <div>
                <p className="text-[12.5px] font-bold text-brand-deeper">Нэг платформ — 4 орчин</p>
                <p className="text-[11px] text-slate-500">Вэбсайт · Админ · Багш · Сурагч</p>
              </div>
            </div>

            <div className="absolute -right-2 -top-3 hidden items-center gap-2 rounded-full border border-emerald-950/[0.06] bg-white px-4 py-2.5 text-[12px] font-bold text-brand-deeper shadow-float sm:inline-flex lg:-right-5">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
              </span>
              Бүртгэл нээлттэй
            </div>
          </div>
        </div>
      </section>

      {/* ───────────── FACT STRIP ───────────── */}
      <section className="relative z-10 -mt-8 lg:-mt-10">
        <div className="container-wide">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[26px] border border-emerald-950/[0.06] bg-emerald-950/[0.06] shadow-card lg:grid-cols-4">
            {[
              { value: String(settings["org.established"] ?? 2023), label: "Байгуулагдсан он", icon: Award },
              { value: `${publishedCourses}+`, label: "Нийтлэгдсэн сургалт", icon: BookOpen },
              { value: `${publicTeachers}`, label: "Танилцуулгатай багш", icon: GraduationCap },
              { value: `${activeClasses}`, label: "Идэвхтэй бүлэг", icon: Users },
            ].map((stat) => (
              <div key={stat.label} className="flex items-center gap-4 bg-white px-5 py-5 sm:px-7 sm:py-6">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <stat.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display text-[24px] font-extrabold leading-none tracking-tight text-brand-deeper sm:text-[28px]">{stat.value}</p>
                  <p className="mt-1.5 text-[12px] font-medium text-slate-500">{stat.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────── PROGRAMS ───────────── */}
      <section className="section bg-brand-cream">
        <div className="container-wide">
          <SectionHeading
            eyebrow="Сургалтын хөтөлбөр"
            title={<>Хүүхэд бүрийн хүсэл сонирхолд <span className="text-gradient">тохирсон чиглэл</span></>}
            description="Хэлний сургалт, математик, программчлал, ЭЕШ-ийн бэлтгэл — бага бүлгийн орчинд сурагч бүрт анхаарал хандуулах боломжтой хөтөлбөрүүд."
            action={{ href: "/courses", label: "Бүх сургалт" }}
          />
          <div className="mt-11 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {courseRows.map((course) => (
              <article key={course.id} className="card-surface card-hover group flex flex-col overflow-hidden rounded-[26px]">
                <Link href={`/courses/${course.slug}`} className="block">
                  <CourseCover category={course.category} className="rounded-t-[26px]" />
                </Link>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-semibold text-slate-500">
                    {course.targetAge && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">{course.targetAge}</span>}
                    {course.duration && <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{course.duration.split("·")[0].trim()}</span>}
                  </div>
                  <h3 className="mt-3 font-display text-[19px] font-bold leading-snug text-brand-deeper transition group-hover:text-emerald-700">
                    <Link href={`/courses/${course.slug}`}>{course.title}</Link>
                  </h3>
                  <p className="mt-2 line-clamp-3 text-[13.5px] leading-relaxed text-slate-500">{course.summary}</p>

                  <div className="mt-4 flex items-center gap-2.5 border-t border-slate-100 pt-4">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-800">
                      {shortName(course.teacherLast, course.teacherFirst).replace(/[^А-Яа-яӨөҮүA-Za-z]/g, "").slice(0, 2).toUpperCase() || "ЗО"}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-semibold text-slate-700">{course.teacherFirst ? shortName(course.teacherLast, course.teacherFirst) : "Багш товлогдох"}</p>
                      <p className="text-[11px] text-slate-400">Хичээл заах багш</p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-slate-400">Сарын төлбөр</p>
                      <p className="font-display text-[16px] font-extrabold text-brand-deeper">{formatMnt(course.monthlyFee)}</p>
                    </div>
                    <Link
                      href={`/apply?course=${course.slug}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-brand-dark text-white transition group-hover:bg-brand-deeper group-hover:pl-0.5"
                      aria-label={`${course.title} — бүртгүүлэх`}
                    >
                      <ArrowUpRight className="h-4.5 w-4.5" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {courseRows.length === 0 && (
            <p className="mt-10 rounded-2xl border border-dashed border-emerald-900/15 bg-white/60 px-6 py-10 text-center text-sm text-slate-500">
              Сургалтын мэдээлэл удахгүй нэмэгдэнэ.
            </p>
          )}
        </div>
      </section>

      {/* ───────────── WHY US ───────────── */}
      <section className="relative overflow-hidden bg-brand-deeper py-20 text-white md:py-28">
        <div className="pattern-dots-light pointer-events-none absolute inset-0 opacity-25" />
        <div className="pointer-events-none absolute -right-20 top-0 h-[420px] w-[420px] rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/4 h-80 w-80 rounded-full bg-brand-lime/[0.08] blur-3xl" />
        <div className="container-wide relative grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="eyebrow-light">Яагаад ЗӨВ ОФФИС?</p>
            <h2 className="mt-4 font-display text-[32px] font-extrabold leading-[1.14] tracking-tight text-white sm:text-[40px] lg:text-[46px]">
              Суралцах орчин зөв байхад
              <br />
              <span className="text-brand-lime">ахиц өөрөө ирдэг.</span>
            </h2>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-emerald-50/65">
              Бид зөвхөн хичээл заахыг бус, сурагч бүрийн сурах дадлыг төлөвшүүлэх, өөртөө итгэх итгэлийг
              бэхжүүлэх орчныг бүрдүүлэхийг эрмэлздэг.
            </p>
            <div className="mt-8 grid max-w-md grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur">
                <Quote className="mb-2 h-5 w-5 text-brand-lime" />
                <p className="text-[13px] leading-relaxed text-emerald-50/80">
                  «Бидний амжилтын хэмжүүр — сурагч бүрийн бодит ахиц.»
                </p>
              </div>
              <div className="flex flex-col justify-between rounded-2xl bg-brand-lime p-4 text-brand-deeper">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] opacity-70">Манай зарчим</span>
                <p className="font-display text-[19px] font-extrabold leading-tight">Хамтдаа хичээцгээе.</p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: Users, n: "01", title: "Бага бүлэг, илүү анхаарал", text: "Бүлгийн хэмжээ бага тул багш сурагч бүрийн оролцоо, ахицыг ажиглаж, хувь хүнд тохирсон дэмжлэг үзүүлдэг." },
              { icon: GraduationCap, n: "02", title: "Туршлагатай багш нар", text: "Сургалтын чиглэл бүрт мэргэшсэн багш нар хөтөлбөрийг тодорхой зорилго, үнэлгээтэйгээр хэрэгжүүлдэг." },
              { icon: MonitorSmartphone, n: "03", title: "Нэгдсэн портал систем", text: "Хуваарь, ирц, дүн, даалгавар, багшийн сэтгэгдэл нэг дор — эцэг эх, сурагч цаг алдалгүй мэдээлэл авдаг." },
              { icon: HeartHandshake, n: "04", title: "Нээлттэй харилцаа", text: "Эцэг эхтэй тогтмол харилцаж, сурагчийн ахиц, анхаарах зүйлсийг нээлттэй ярилцаж, хамтран шийддэг." },
            ].map((f, i) => (
              <div
                key={f.n}
                className={`group relative overflow-hidden rounded-[26px] border border-white/10 bg-white/[0.055] p-6 backdrop-blur transition duration-300 hover:-translate-y-1 hover:border-brand-lime/30 hover:bg-white/[0.085] ${i === 0 ? "sm:translate-y-5" : ""} ${i === 3 ? "sm:translate-y-5" : ""}`}
              >
                <div className="flex items-start justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-lime text-brand-deeper">
                    <f.icon className="h-5.5 w-5.5" />
                  </span>
                  <span className="font-display text-[13px] font-bold text-white/25">{f.n}</span>
                </div>
                <h3 className="mt-5 font-display text-[18px] font-bold leading-snug text-white">{f.title}</h3>
                <p className="mt-2.5 text-[13.5px] leading-[1.75] text-emerald-50/65">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────── METHODOLOGY ───────────── */}
      <section className="section relative overflow-hidden bg-white">
        <div className="container-wide">
          <SectionHeading
            eyebrow="Сурах арга барил"
            title={<>Хэрхэн суралцах вэ? <span className="text-gradient">Дөрвөн тодорхой алхам</span></>}
            description="Эхний танилцлаас эхлээд үр дүнг үнэлэх хүртэлх үйл явц бүр тодорхой, хэмжигдэхүйц байна."
            align="center"
          />
          <div className="relative mt-14 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            <div className="pointer-events-none absolute left-[12%] right-[12%] top-[52px] hidden border-t-2 border-dashed border-emerald-200 xl:block" />
            {STEPS.map((step, i) => (
              <div
                key={step.n}
                className={`relative rounded-[26px] border p-6 transition duration-300 hover:-translate-y-1 hover:shadow-card ${
                  i === 2 ? "border-transparent bg-brand-deeper text-white" : "border-emerald-950/[0.07] bg-brand-cream/60"
                }`}
              >
                <div className="relative flex items-center justify-between">
                  <span className={`flex h-14 w-14 items-center justify-center rounded-2xl ${i === 2 ? "bg-brand-lime text-brand-deeper" : "bg-white text-emerald-700 shadow-soft"}`}>
                    <step.icon className="h-6 w-6" />
                  </span>
                  <span className={`font-display text-[34px] font-extrabold leading-none ${i === 2 ? "text-white/15" : "text-emerald-900/10"}`}>{step.n}</span>
                </div>
                <h3 className={`mt-6 font-display text-[19px] font-bold ${i === 2 ? "text-white" : "text-brand-deeper"}`}>{step.title}</h3>
                <p className={`mt-2.5 text-[13.5px] leading-[1.75] ${i === 2 ? "text-emerald-50/70" : "text-slate-500"}`}>{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────── BENEFITS ───────────── */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-soft/70 to-brand-cream py-20 md:py-24">
        <div className="container-wide grid items-center gap-12 lg:grid-cols-[1fr_0.92fr]">
          <div>
            <p className="eyebrow">Суралцагчид юу олж авах вэ?</p>
            <h2 className="mt-4 max-w-xl font-display text-[32px] font-extrabold leading-[1.14] tracking-tight text-brand-deeper sm:text-[40px]">
              Хичээлийн дүнгээс давсан <span className="text-gradient">амьдралын ур чадвар</span>
            </h2>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-slate-500">
              Сургалт бүр сурагчийн мэдлэг, дадал, хандлагыг хамт хөгжүүлэхээр төлөвлөгддөг. Үүний үр дүнд:
            </p>
            <ul className="mt-7 space-y-3.5">
              {BENEFITS.map((b) => (
                <li key={b} className="flex items-start gap-3 text-[14.5px] leading-relaxed text-slate-700">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                  {b}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/courses">
                <Button size="md">Сургалтаа сонгох <ArrowRight className="h-4 w-4" /></Button>
              </Link>
              <Link href="/about">
                <Button variant="outline" size="md">Бидний тухай</Button>
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[470px]">
            <div className="absolute -inset-6 rounded-[44px] bg-gradient-to-br from-brand-mint/70 to-brand-lime/30 blur-2xl" />
            <div className="relative rounded-[32px] border border-emerald-950/[0.06] bg-white p-5 shadow-float sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700">Порталын жишээ харагдац</p>
                  <h3 className="mt-1 font-display text-[18px] font-bold text-brand-deeper">Сурагчийн өдрийн тойм</h3>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-dark text-brand-lime">
                  <GraduationCap className="h-5 w-5" />
                </span>
              </div>

              <div className="mt-5 rounded-2xl bg-brand-deeper p-4 text-white">
                <div className="flex items-center justify-between text-[11px] text-emerald-100/60">
                  <span>Өнөөдрийн хуваарь</span>
                  <CalendarDays className="h-3.5 w-3.5" />
                </div>
                <div className="mt-3 space-y-2.5">
                  {[
                    { time: "16:30", name: "Математикийн гүнзгийрүүлсэн сургалт", room: "101 тоот" },
                    { time: "17:00", name: "Англи хэлний ярианы клуб", room: "201 тоот" },
                  ].map((c) => (
                    <div key={c.time} className="flex items-center gap-3 rounded-xl bg-white/[0.07] px-3 py-2.5">
                      <span className="font-display text-[13px] font-bold text-brand-lime">{c.time}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-semibold">{c.name}</p>
                        <p className="text-[10.5px] text-emerald-100/55">{c.room}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-3.5">
                <div className="rounded-2xl border border-emerald-950/[0.06] bg-brand-cream p-4">
                  <p className="text-[11px] font-semibold text-slate-500">Даалгавар</p>
                  <p className="mt-1 font-display text-[22px] font-extrabold text-brand-deeper">2</p>
                  <div className="mt-3 space-y-1.5">
                    <div className="h-1.5 w-full rounded-full bg-emerald-100"><div className="h-full w-2/3 rounded-full bg-emerald-600" /></div>
                    <p className="text-[10.5px] text-slate-400">Илгээхэд бэлэн</p>
                  </div>
                </div>
                <div className="rounded-2xl border border-emerald-950/[0.06] bg-brand-cream p-4">
                  <p className="text-[11px] font-semibold text-slate-500">Шинэ мэдээлэл</p>
                  <div className="mt-2.5 space-y-2">
                    {["Дүн нэмэгдсэн", "Багшийн сэтгэгдэл", "Зарлал нийтлэгдсэн"].map((t) => (
                      <p key={t} className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> {t}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-4 -right-3 hidden items-center gap-2.5 rounded-2xl border border-emerald-950/[0.06] bg-white px-4 py-3 shadow-float sm:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-lime text-brand-deeper"><Target className="h-4 w-4" /></span>
              <div>
                <p className="text-[12px] font-bold text-brand-deeper">Зорилгоо мэдэж суралц</p>
                <p className="text-[10.5px] text-slate-500">Ахицаа алхам бүрээр хяна</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ───────────── TEACHERS ───────────── */}
      <section className="section bg-white">
        <div className="container-wide">
          <SectionHeading
            eyebrow="Манай багш нар"
            title={<>Мэдлэгээ хуваалцдаг <span className="text-gradient">багш нар</span></>}
            description="Багш бүр өөрийн чиглэлд мэргэшсэн, сурагчдын хүсэл сонирхол, сурах хурдыг ойлгож ажилладаг."
            action={{ href: "/teachers", label: "Бүх багш нар" }}
          />
          <div className="mt-11 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {teacherRows.map((t, i) => (
              <article key={t.id} className="group relative overflow-hidden rounded-[26px] border border-emerald-950/[0.07] bg-brand-cream/60 p-6 transition duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-card">
                <div className="flex items-start justify-between">
                  <div className="relative flex h-[74px] w-[74px] items-center justify-center rounded-[22px] bg-gradient-to-br from-brand-dark to-emerald-600 font-display text-[24px] font-extrabold text-brand-lime shadow-soft">
                    {shortName(t.lastName, t.firstName).replace(/[^А-Яа-яӨөҮүA-Za-z.]/g, "").slice(0, 4)}
                    <span className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-brand-lime text-brand-deeper">
                      <GraduationCap className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <span className="font-display text-[13px] font-bold text-emerald-900/15">0{i + 1}</span>
                </div>
                <h3 className="mt-5 font-display text-[19px] font-bold text-brand-deeper">{shortName(t.lastName, t.firstName)}</h3>
                <p className="mt-1 text-[12.5px] font-semibold text-emerald-700">{t.specialization || "Багш"}</p>
                <p className="mt-3 line-clamp-3 text-[13px] leading-relaxed text-slate-500">{t.bio || "ЗӨВ ОФФИС боловсролын төвийн багш."}</p>
                <div className="mt-5 flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-400">
                  <span className="h-1 w-1 rounded-full bg-brand-lime" /> ZUV OFFICE EDUCATION CENTER
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────── VALUES / VERIFIED PHILOSOPHY ───────────── */}
      <section className="relative overflow-hidden bg-brand-cream py-20 md:py-24">
        <div className="container-wide">
          <div className="rounded-[36px] border border-emerald-950/[0.06] bg-white px-6 py-10 shadow-soft sm:px-10 md:px-14 md:py-14">
            <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:items-center">
              <div>
                <p className="eyebrow">Бидний үнэт зүйлс</p>
                <h2 className="mt-4 font-display text-[30px] font-extrabold leading-[1.15] tracking-tight text-brand-deeper sm:text-[36px]">
                  Итгэл, хүндэтгэл, <span className="text-gradient">хамтын хүч.</span>
                </h2>
                <p className="mt-4 text-[14.5px] leading-relaxed text-slate-500">
                  Бид байгууллагынхаа нэрийн өмнөөс баталгаажаагүй амжилт, тоо баримт, сурагчдын сэтгэгдлийг
                  сурталчлахгүй. Харин бодит үйл явц, багш нарын маань мэргэжлийн хандлага, сурагч бүрийн
                  өдөр тутмын ахиц дээр анхаардаг.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {VALUES.map((v) => (
                  <div key={v.title} className="rounded-2xl bg-brand-cream/70 p-5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-soft">
                      <v.icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 font-display text-[16px] font-bold text-brand-deeper">{v.title}</h3>
                    <p className="mt-2 text-[13px] leading-[1.7] text-slate-500">{v.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ───────────── NEWS ───────────── */}
      <section className="section bg-white">
        <div className="container-wide">
          <SectionHeading
            eyebrow="Мэдээ ба зөвлөгөө"
            title={<>Сүүлийн мэдээ, <span className="text-gradient">хэрэгтэй зөвлөгөө</span></>}
            description="Сургалтын зарлал, элсэлтийн мэдээлэл, сурагч, эцэг эхчүүдэд хэрэгтэй практик зөвлөгөөг эндээс уншина уу."
            action={{ href: "/news", label: "Бүх мэдээ" }}
          />
          <div className="mt-11 grid gap-6 md:grid-cols-3">
            {newsRows.map((n, i) => (
              <article key={n.id} className={`group flex flex-col overflow-hidden rounded-[26px] border border-emerald-950/[0.07] bg-brand-cream/50 transition duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-card ${i === 0 ? "md:col-span-1" : ""}`}>
                <Link href={`/news/${n.slug}`} className="relative block h-52 overflow-hidden bg-emerald-950">
                  {n.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={n.imageUrl} alt={n.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-dark via-emerald-700 to-teal-600">
                      <BookOpen className="h-14 w-14 text-white/25" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-brand-deeper/45 via-transparent to-transparent" />
                  {n.categoryName && (
                    <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold text-brand-deeper shadow-sm backdrop-blur">
                      {n.categoryName}
                    </span>
                  )}
                </Link>
                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-slate-400">
                    <CalendarDays className="h-3.5 w-3.5" /> {formatDate(n.publishedAt, { year: false })}
                  </p>
                  <h3 className="mt-2.5 font-display text-[19px] font-bold leading-snug text-brand-deeper">
                    <Link href={`/news/${n.slug}`} className="transition group-hover:text-emerald-700">{n.title}</Link>
                  </h3>
                  <p className="mt-2.5 line-clamp-3 flex-1 text-[13.5px] leading-relaxed text-slate-500">{n.excerpt}</p>
                  <Link href={`/news/${n.slug}`} className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-bold text-emerald-700">
                    Дэлгэрэнгүй <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────── GALLERY ───────────── */}
      <section className="section bg-brand-cream">
        <div className="container-wide">
          <SectionHeading
            eyebrow="Зургийн цомог"
            title={<>Суралцах орчин, <span className="text-gradient">мөчүүд</span></>}
            description="ЗӨВ ОФФИС боловсролын төвийн орчин, сургалтын үйл явцын зургуудаас."
            action={{ href: "/gallery", label: "Бүх зураг" }}
          />
          <div className="mt-11">
            {galleryRows.length > 0 ? (
              <GalleryGrid items={galleryRows.map((g) => ({ id: g.id, title: g.title, description: g.description, imageUrl: g.imageUrl }))} />
            ) : (
              <p className="rounded-2xl border border-dashed border-emerald-900/15 bg-white/60 px-6 py-10 text-center text-sm text-slate-500">Зургууд удахгүй нэмэгдэнэ.</p>
            )}
          </div>
        </div>
      </section>

      {/* ───────────── FAQ ───────────── */}
      <section className="section bg-white">
        <div className="container-wide grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow">Түгээмэл асуулт</p>
            <h2 className="mt-4 font-display text-[32px] font-extrabold leading-[1.14] tracking-tight text-brand-deeper sm:text-[40px]">
              Асуултад <span className="text-gradient">хариулт</span>
            </h2>
            <p className="mt-4 max-w-sm text-[14.5px] leading-relaxed text-slate-500">
              Бүртгэл, хуваарь, төлбөр, хичээлийн үйл явцын талаарх түгээмэл асуултууд. Энд хариулт олдоогүй бол
              бидэнтэй шууд холбогдоорой.
            </p>
            <div className="mt-7 space-y-3">
              <a href={SITE.phoneHref} className="flex items-center gap-3 rounded-2xl border border-emerald-950/[0.07] bg-brand-cream/60 px-4 py-3.5 transition hover:border-emerald-700/20 hover:bg-emerald-50/50">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-soft"><Phone className="h-4 w-4" /></span>
                <div>
                  <p className="text-[11px] font-medium text-slate-400">Утсаар холбогдох</p>
                  <p className="text-[14px] font-bold text-brand-deeper">{phone}</p>
                </div>
              </a>
              <a href={`mailto:${email}`} className="flex items-center gap-3 rounded-2xl border border-emerald-950/[0.07] bg-brand-cream/60 px-4 py-3.5 transition hover:border-emerald-700/20 hover:bg-emerald-50/50">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-soft"><Mail className="h-4 w-4" /></span>
                <div>
                  <p className="text-[11px] font-medium text-slate-400">Имэйлээр</p>
                  <p className="text-[14px] font-bold text-brand-deeper">{email}</p>
                </div>
              </a>
            </div>
          </div>
          <FaqAccordion />
        </div>
      </section>

      {/* ───────────── CTA ───────────── */}
      <section className="pb-16 pt-4 md:pb-24">
        <div className="container-wide">
          <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-br from-brand-dark via-[#0A5441] to-[#04281F] px-6 py-12 text-white shadow-float sm:px-10 md:px-14 md:py-16">
            <div className="pattern-dots-light pointer-events-none absolute inset-0 opacity-30" />
            <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-brand-lime/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-emerald-400/15 blur-3xl" />
            <div className="pointer-events-none absolute right-10 top-1/2 hidden -translate-y-1/2 rotate-6 lg:block">
              <div className="rounded-[28px] border border-white/10 bg-white/[0.07] p-5 backdrop-blur">
                <Sparkles className="h-6 w-6 text-brand-lime" />
                <p className="mt-4 font-display text-[22px] font-extrabold leading-tight text-white">Эхний алхамаа<br />өнөөдөр хий.</p>
                <p className="mt-2 text-[12px] text-emerald-50/60">Бүртгэлийн хүсэлт 2 минутын дотор.</p>
              </div>
            </div>
            <div className="relative max-w-2xl">
              <p className="eyebrow-light">Хамтдаа эхэлцгээе</p>
              <h2 className="mt-4 font-display text-[32px] font-extrabold leading-[1.12] tracking-tight text-white sm:text-[42px]">
                Хүүхдийнхээ ирээдүйн төлөө <span className="text-brand-lime">эхний алхмыг</span> хийгээрэй.
              </h2>
              <p className="mt-4 max-w-lg text-[14.5px] leading-relaxed text-emerald-50/70">
                Сургалтын хүсэлтээ цахимаар илгээгээрэй. Манай ажилтан тантай холбогдож, тохирох бүлэг,
                хуваарийн талаар дэлгэрэнгүй мэдээлнэ.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/apply">
                  <Button variant="lime" size="lg" className="h-[52px] rounded-2xl px-6">
                    Сургалтад бүртгүүлэх <ArrowUpRight className="h-4 w-4" />
                  </Button>
                </Link>
                <a href={SITE.phoneHref}>
                  <Button variant="outline" size="lg" className="h-[52px] rounded-2xl border-white/20 bg-white/[0.06] px-6 text-white hover:border-white/40 hover:bg-white/10">
                    <Phone className="h-4 w-4" /> {phone}
                  </Button>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ───────────── LOCATION / CONTACT ───────────── */}
      <section className="pb-20 md:pb-28">
        <div className="container-wide grid gap-8 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="flex flex-col justify-center">
            <p className="eyebrow">Байршил ба холбоо барих</p>
            <h2 className="mt-4 font-display text-[30px] font-extrabold leading-[1.15] tracking-tight text-brand-deeper sm:text-[36px]">
              Цэцэрлэг суманд <span className="text-gradient">танайг хүлээж байна</span>
            </h2>
            <p className="mt-4 max-w-md text-[14.5px] leading-relaxed text-slate-500">
              Асуулт, санал хүсэлт, бүртгэлийн талаар бидэнтэй доорх сувгаар холбогдоорой. Бид ажлын өдрүүдэд
              холбогдоход бэлэн байна.
            </p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {[
                { icon: MapPin, label: "Хаяг", value: settingString(settings, "contact.address", SITE.locationFull) },
                { icon: Phone, label: "Утас", value: phone, href: SITE.phoneHref },
                { icon: Mail, label: "Имэйл", value: email, href: `mailto:${email}` },
                { icon: Facebook, label: "Facebook", value: "ZUV Office Education Center", href: SITE.facebook },
              ].map((c) => {
                const inner = (
                  <>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <c.icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-slate-400">{c.label}</p>
                      <p className="mt-0.5 break-words text-[13px] font-semibold leading-snug text-brand-deeper">{c.value}</p>
                    </div>
                  </>
                );
                return c.href ? (
                  <a key={c.label} href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="flex items-start gap-3 rounded-2xl border border-emerald-950/[0.07] bg-white p-4 transition hover:border-emerald-700/20 hover:shadow-soft">
                    {inner}
                  </a>
                ) : (
                  <div key={c.label} className="flex items-start gap-3 rounded-2xl border border-emerald-950/[0.07] bg-white p-4">
                    {inner}
                  </div>
                );
              })}
            </div>
            <Link href="/contact" className="mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-bold text-emerald-700 hover:underline">
              Мессеж илгээх <Send className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="relative min-h-[360px] overflow-hidden rounded-[30px] border border-emerald-950/[0.07] bg-emerald-50 shadow-card">
            <iframe
              title="ЗӨВ ОФФИС — Цэцэрлэг сум, Архангай аймгийн газрын зураг"
              src={`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`}
              className="h-full min-h-[360px] w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </div>
      </section>
    </>
  );
}
