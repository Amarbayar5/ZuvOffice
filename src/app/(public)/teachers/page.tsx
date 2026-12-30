import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, count, eq, isNull } from "drizzle-orm";
import { ArrowUpRight, BookOpen, GraduationCap, Quote } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { shortName } from "@/lib/utils";
import { PageHero } from "@/components/public/page-hero";

export const metadata: Metadata = {
  title: "Багш нар",
  description: "ЗӨВ ОФФИС боловсролын төвийн мэргэшсэн, туршлагатай багш нарын танилцуулга.",
};

export default async function TeachersPage() {
  const db = await getDb();
  const rows = await db
    .select({
      id: s.teachers.id,
      firstName: s.users.firstName,
      lastName: s.users.lastName,
      specialization: s.teachers.specialization,
      bio: s.teachers.bio,
      qualifications: s.teachers.qualifications,
    })
    .from(s.teachers)
    .innerJoin(s.users, eq(s.teachers.userId, s.users.id))
    .where(and(eq(s.teachers.isPublic, true), isNull(s.teachers.deletedAt), eq(s.users.status, "ACTIVE")))
    .orderBy(asc(s.teachers.createdAt));

  const courseCounts = rows.length
    ? await db
        .select({ teacherId: s.courses.teacherId, value: count() })
        .from(s.courses)
        .where(eq(s.courses.status, "PUBLISHED"))
        .groupBy(s.courses.teacherId)
    : [];
  const countMap = new Map(courseCounts.map((c) => [c.teacherId, Number(c.value)]));

  return (
    <>
      <PageHero
        eyebrow="Манай багш нар"
        title={<>Мэдлэгээ хуваалцдаг <span className="text-gradient">багш нар</span></>}
        description="Багш бүр өөрийн чиглэлд мэргэшсэн, сурагчдын хүсэл сонирхол, сурах хурдыг ойлгож, хувь хүнд нь анхаарч ажилладаг. Танилцаарай."
        crumbs={[{ label: "Багш нар" }]}
      />

      <section className="section bg-white">
        <div className="container-wide">
          {rows.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-emerald-900/15 bg-brand-cream/50 px-6 py-14 text-center text-sm text-slate-500">
              Багш нарын танилцуулга удахгүй нэмэгдэнэ.
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((t, i) => {
                const name = shortName(t.lastName, t.firstName);
                const initials = name.replace(/[^А-Яа-яӨөҮүA-Za-z.]/g, "").slice(0, 2).toUpperCase();
                return (
                  <article key={t.id} className="group relative overflow-hidden rounded-[30px] border border-emerald-950/[0.07] bg-brand-cream/50 transition duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-card">
                    <div className="relative h-32 overflow-hidden bg-gradient-to-br from-brand-deeper via-[#0A5441] to-emerald-700">
                      <div className="pattern-dots-light absolute inset-0 opacity-30" />
                      <div className="absolute -right-8 -top-10 h-40 w-40 rounded-full border border-white/10" />
                      <span className="absolute right-4 top-4 font-display text-[13px] font-bold text-white/25">0{i + 1}</span>
                      <span className="absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-brand-mint backdrop-blur">
                        <GraduationCap className="h-3 w-3" /> Багш
                      </span>
                    </div>
                    <div className="relative px-6 pb-6">
                      <div className="-mt-10 flex h-[84px] w-[84px] items-center justify-center rounded-[26px] border-4 border-white bg-gradient-to-br from-emerald-600 to-brand-deeper font-display text-[26px] font-extrabold text-brand-lime shadow-soft">
                        {initials || "Б"}
                      </div>
                      <h2 className="mt-4 font-display text-[21px] font-bold text-brand-deeper">{name}</h2>
                      <p className="mt-1 text-[13px] font-semibold text-emerald-700">{t.specialization || "Багш"}</p>
                      {t.bio && <p className="mt-3.5 text-[13.5px] leading-[1.8] text-slate-500">{t.bio}</p>}
                      {t.qualifications && (
                        <p className="mt-3 inline-flex items-start gap-2 rounded-xl bg-emerald-50/70 px-3 py-2 text-[12px] leading-relaxed text-emerald-800">
                          <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {t.qualifications}
                        </p>
                      )}
                      <div className="mt-5 flex items-center justify-between border-t border-slate-200/70 pt-4 text-[12px]">
                        <span className="font-medium text-slate-400">Нийтэлсэн сургалт</span>
                        <span className="rounded-full bg-white px-2.5 py-1 font-bold text-brand-deeper shadow-sm">
                          {countMap.get(t.id) ?? 0} сургалт
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="pb-20 md:pb-24">
        <div className="container-wide">
          <div className="relative overflow-hidden rounded-[34px] border border-emerald-950/[0.06] bg-white p-8 shadow-soft sm:p-10">
            <Quote className="h-8 w-8 text-brand-lime" />
            <h2 className="mt-4 max-w-2xl font-display text-[26px] font-extrabold leading-tight text-brand-deeper sm:text-[32px]">
              Хүүхэд бүрийн авьяасыг нээж, <span className="text-gradient">итгэлтэй ирээдүйг</span> хамтдаа бүтээе.
            </h2>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/courses" className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-dark px-5 text-sm font-semibold text-white hover:bg-brand-deeper">
                Сургалтууд үзэх <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link href="/apply" className="inline-flex h-11 items-center gap-2 rounded-xl border border-emerald-900/15 px-5 text-sm font-semibold text-brand-deeper hover:bg-emerald-50">
                Бүртгүүлэх
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
