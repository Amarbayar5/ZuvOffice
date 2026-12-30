import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { ArrowUpRight, Clock, Search, Users } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { formatMnt } from "@/lib/format";
import { shortName } from "@/lib/utils";
import { CourseCover } from "@/components/public/course-visual";
import { PageHero } from "@/components/public/page-hero";

export const metadata: Metadata = {
  title: "Сургалтууд",
  description: "ЗӨВ ОФФИС боловсролын төвийн хэлний, математикийн, программчлалын болон ЭЕШ-ийн бэлтгэл сургалтууд.",
};

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const activeCategory = sp.category?.trim() || "";
  const q = sp.q?.trim().toLowerCase() || "";
  const db = await getDb();

  const all = await db
    .select({
      id: s.courses.id,
      slug: s.courses.slug,
      title: s.courses.title,
      summary: s.courses.summary,
      category: s.courses.category,
      targetAge: s.courses.targetAge,
      duration: s.courses.duration,
      monthlyFee: s.courses.monthlyFee,
      isFeatured: s.courses.isFeatured,
      teacherFirst: s.users.firstName,
      teacherLast: s.users.lastName,
    })
    .from(s.courses)
    .leftJoin(s.teachers, eq(s.courses.teacherId, s.teachers.id))
    .leftJoin(s.users, eq(s.teachers.userId, s.users.id))
    .where(and(eq(s.courses.status, "PUBLISHED"), isNull(s.courses.deletedAt)))
    .orderBy(desc(s.courses.isFeatured), asc(s.courses.createdAt));

  const categories = [...new Set(all.map((c) => c.category))];
  const filtered = all.filter((c) => {
    const catOk = !activeCategory || c.category === activeCategory;
    const qOk = !q || `${c.title} ${c.summary} ${c.category}`.toLowerCase().includes(q);
    return catOk && qOk;
  });

  return (
    <>
      <PageHero
        eyebrow="Сургалтын хөтөлбөр"
        title={<>Хүүхэд бүрт тохирсон <span className="text-gradient">сургалтаа олоорой</span></>}
        description="Хэлний сургалт, математик, программчлал, ЭЕШ-ийн бэлтгэл — бага бүлгийн орчинд сурагч бүрт анхаарал хандуулсан хөтөлбөрүүд. Сургалт бүрийн дэлгэрэнгүйг үзэж, өөрт тохирохыг сонгоорой."
        crumbs={[{ label: "Сургалтууд" }]}
      />

      <section className="section bg-white !pt-10 md:!pt-12">
        <div className="container-wide">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              <Link
                href="/courses"
                className={`rounded-full border px-4 py-2 text-[13px] font-semibold transition ${
                  !activeCategory
                    ? "border-emerald-700 bg-brand-dark text-white"
                    : "border-emerald-900/10 bg-white text-slate-600 hover:border-emerald-700/30 hover:text-emerald-800"
                }`}
              >
                Бүгд ({all.length})
              </Link>
              {categories.map((cat) => (
                <Link
                  key={cat}
                  href={`/courses?category=${encodeURIComponent(cat)}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                  className={`rounded-full border px-4 py-2 text-[13px] font-semibold transition ${
                    activeCategory === cat
                      ? "border-emerald-700 bg-brand-dark text-white"
                      : "border-emerald-900/10 bg-white text-slate-600 hover:border-emerald-700/30 hover:text-emerald-800"
                  }`}
                >
                  {cat}
                </Link>
              ))}
            </div>
            <form action="/courses" className="relative w-full lg:w-72">
              {activeCategory && <input type="hidden" name="category" value={activeCategory} />}
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                name="q"
                defaultValue={sp.q ?? ""}
                placeholder="Сургалт хайх..."
                className="h-11 w-full rounded-full border border-emerald-900/10 bg-brand-cream/60 pl-10 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
              />
            </form>
          </div>

          {filtered.length === 0 ? (
            <div className="mt-12 rounded-[28px] border border-dashed border-emerald-900/15 bg-brand-cream/50 px-6 py-16 text-center">
              <p className="font-display text-lg font-bold text-brand-deeper">Сургалт олдсонгүй</p>
              <p className="mt-2 text-sm text-slate-500">Хайлтын үг эсвэл ангилалаа өөрчилж үзээрэй.</p>
              <Link href="/courses" className="mt-5 inline-flex text-sm font-semibold text-emerald-700 hover:underline">
                Бүх сургалтыг харах
              </Link>
            </div>
          ) : (
            <div className="mt-9 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((course) => (
                <article key={course.id} className="card-surface card-hover group flex flex-col overflow-hidden rounded-[28px]">
                  <Link href={`/courses/${course.slug}`} className="relative block">
                    <CourseCover category={course.category} className="rounded-t-[28px]" />
                    {course.isFeatured && (
                      <span className="absolute right-4 top-4 rounded-full bg-brand-lime px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider text-brand-deeper shadow-sm">
                        Онцлох
                      </span>
                    )}
                  </Link>
                  <div className="flex flex-1 flex-col p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-semibold text-slate-500">
                      {course.targetAge && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">{course.targetAge}</span>}
                      {course.duration && <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{course.duration}</span>}
                    </div>
                    <h2 className="mt-3 font-display text-[21px] font-bold leading-snug text-brand-deeper transition group-hover:text-emerald-700">
                      <Link href={`/courses/${course.slug}`}>{course.title}</Link>
                    </h2>
                    <p className="mt-2.5 line-clamp-3 flex-1 text-[14px] leading-relaxed text-slate-500">{course.summary}</p>

                    <div className="mt-5 flex items-center gap-2.5 border-t border-slate-100 pt-4">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-800">
                        {shortName(course.teacherLast, course.teacherFirst).replace(/[^А-Яа-яӨөҮүA-Za-z.]/g, "").slice(0, 2).toUpperCase() || "ЗО"}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-semibold text-slate-700">
                          {course.teacherFirst ? shortName(course.teacherLast, course.teacherFirst) : "Багш товлогдох"}
                        </p>
                        <p className="text-[11px] text-slate-400">Хичээл заах багш</p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-end justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-slate-400">Сарын төлбөр</p>
                        <p className="font-display text-[17px] font-extrabold text-brand-deeper">{formatMnt(course.monthlyFee)}</p>
                      </div>
                      <Link
                        href={`/courses/${course.slug}`}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand-dark px-4 text-[12.5px] font-semibold text-white transition group-hover:bg-brand-deeper"
                      >
                        Дэлгэрэнгүй <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="pb-20 md:pb-24">
        <div className="container-wide">
          <div className="flex flex-col items-start justify-between gap-6 rounded-[32px] bg-brand-deeper px-6 py-9 text-white sm:px-10 md:flex-row md:items-center">
            <div>
              <p className="eyebrow-light">Сонголт хийхэд тусламж хэрэгтэй юу?</p>
              <h2 className="mt-3 font-display text-[24px] font-extrabold leading-tight text-white sm:text-[30px]">
                Хүүхдэд тохирох сургалтыг хамтдаа сонгоцгооё.
              </h2>
              <p className="mt-2 text-[14px] text-emerald-50/65">Манай багш нар түвшин тогтоож, зөвлөгөө өгнө.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/apply" className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-lime px-5 text-sm font-bold text-brand-deeper hover:bg-[#c9e75b]">
                Бүртгүүлэх <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link href="/contact" className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/15 px-5 text-sm font-semibold text-white hover:bg-white/10">
                Холбоо барих
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
