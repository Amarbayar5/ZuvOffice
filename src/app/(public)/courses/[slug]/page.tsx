import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, isNull, ne } from "drizzle-orm";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  Clock,
  GraduationCap,
  MapPin,
  Phone,
  Users,
} from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { formatMnt } from "@/lib/format";
import { SITE, WEEKDAYS } from "@/lib/constants";
import { shortName } from "@/lib/utils";
import { CourseCover } from "@/components/public/course-visual";
import { Button } from "@/components/ui/button";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const db = await getDb();
  const [course] = await db
    .select({ title: s.courses.title, summary: s.courses.summary })
    .from(s.courses)
    .where(and(eq(s.courses.slug, slug), eq(s.courses.status, "PUBLISHED"), isNull(s.courses.deletedAt)))
    .limit(1);
  if (!course) return { title: "Сургалт олдсонгүй" };
  return { title: course.title, description: course.summary };
}

export default async function CourseDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = await getDb();
  const [row] = await db
    .select({
      course: s.courses,
      teacherId: s.teachers.id,
      teacherSpecialization: s.teachers.specialization,
      teacherBio: s.teachers.bio,
      teacherFirst: s.users.firstName,
      teacherLast: s.users.lastName,
    })
    .from(s.courses)
    .leftJoin(s.teachers, eq(s.courses.teacherId, s.teachers.id))
    .leftJoin(s.users, eq(s.teachers.userId, s.users.id))
    .where(and(eq(s.courses.slug, slug), eq(s.courses.status, "PUBLISHED"), isNull(s.courses.deletedAt)))
    .limit(1);

  if (!row) notFound();
  const course = row.course;

  const [classRows, related] = await Promise.all([
    db
      .select({
        id: s.classes.id,
        name: s.classes.name,
        code: s.classes.code,
        room: s.classes.room,
        scheduleNote: s.classes.scheduleNote,
        status: s.classes.status,
        dayOfWeek: s.schedules.dayOfWeek,
        startTime: s.schedules.startTime,
        endTime: s.schedules.endTime,
        roomSched: s.schedules.room,
      })
      .from(s.classes)
      .leftJoin(s.schedules, eq(s.schedules.classId, s.classes.id))
      .where(and(eq(s.classes.courseId, course.id), ne(s.classes.status, "ARCHIVED"), isNull(s.classes.deletedAt)))
      .orderBy(asc(s.schedules.dayOfWeek), asc(s.schedules.startTime)),
    db
      .select({
        id: s.courses.id,
        slug: s.courses.slug,
        title: s.courses.title,
        summary: s.courses.summary,
        category: s.courses.category,
        monthlyFee: s.courses.monthlyFee,
      })
      .from(s.courses)
      .where(and(eq(s.courses.status, "PUBLISHED"), isNull(s.courses.deletedAt), ne(s.courses.id, course.id)))
      .orderBy(asc(s.courses.createdAt))
      .limit(3),
  ]);

  const scheduleMap = new Map<string, { name: string; slots: { day: number; start: string; end: string; room: string | null }[] }>();
  for (const c of classRows) {
    const entry = scheduleMap.get(c.id) ?? { name: c.name, slots: [] };
    if (c.dayOfWeek && c.startTime && c.endTime) {
      entry.slots.push({ day: c.dayOfWeek, start: c.startTime, end: c.endTime, room: c.roomSched || c.room });
    }
    scheduleMap.set(c.id, entry);
  }
  const scheduleEntries = [...scheduleMap.values()].filter((e) => e.slots.length > 0);

  const teacherName = row.teacherFirst ? shortName(row.teacherLast, row.teacherFirst) : null;

  return (
    <>
      <section className="relative overflow-hidden border-b border-emerald-950/[0.06] bg-brand-cream">
        <div className="pointer-events-none absolute inset-0 bg-hero-glow" />
        <div className="container-wide relative pb-14 pt-8">
          <nav aria-label="Хуудасны зам" className="mb-7 flex flex-wrap items-center gap-1.5 text-[12.5px] text-slate-500">
            <Link href="/" className="hover:text-emerald-700">Нүүр</Link>
            <span className="text-slate-300">/</span>
            <Link href="/courses" className="hover:text-emerald-700">Сургалтууд</Link>
            <span className="text-slate-300">/</span>
            <span className="font-medium text-slate-700">{course.category}</span>
          </nav>

          <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11.5px] font-bold text-emerald-800">{course.category}</span>
                {course.isFeatured && <span className="rounded-full bg-brand-lime px-3 py-1 text-[11.5px] font-bold text-brand-deeper">Онцлох сургалт</span>}
              </div>
              <h1 className="mt-4 font-display text-[34px] font-extrabold leading-[1.08] tracking-tight text-brand-deeper sm:text-[44px]">
                {course.title}
              </h1>
              <p className="mt-4 max-w-xl text-[15.5px] leading-relaxed text-slate-600">{course.summary}</p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link href={`/apply?course=${course.slug}`}>
                  <Button size="lg" className="h-[50px] rounded-2xl px-6">
                    Энэ сургалтад бүртгүүлэх <ArrowUpRight className="h-4 w-4" />
                  </Button>
                </Link>
                <a href={SITE.phoneHref}>
                  <Button variant="outline" size="lg" className="h-[50px] rounded-2xl bg-white/70 px-5">
                    <Phone className="h-4 w-4" /> {SITE.phone}
                  </Button>
                </a>
              </div>

              <div className="mt-8 flex flex-wrap gap-x-7 gap-y-3 text-[13px] font-medium text-slate-600">
                {course.targetAge && <span className="inline-flex items-center gap-2"><Users className="h-4 w-4 text-emerald-600" />{course.targetAge}</span>}
                {course.duration && <span className="inline-flex items-center gap-2"><Clock className="h-4 w-4 text-emerald-600" />{course.duration}</span>}
                {course.capacity && <span className="inline-flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-emerald-600" />Бүлэгт {course.capacity} хүртэл сурагч</span>}
              </div>
            </div>

            <div className="relative">
              <div className="absolute -inset-5 rounded-[44px] bg-gradient-to-br from-brand-mint/70 to-brand-lime/30 blur-2xl" />
              <div className="relative overflow-hidden rounded-[32px] border border-emerald-950/[0.06] bg-white p-2 shadow-float">
                <CourseCover category={course.category} className="h-64 rounded-[24px] sm:h-72" />
                <div className="grid grid-cols-2 gap-3 p-3 pt-4">
                  <div className="rounded-2xl bg-brand-cream px-4 py-3">
                    <p className="text-[11px] font-medium text-slate-400">Сарын төлбөр</p>
                    <p className="mt-0.5 font-display text-[20px] font-extrabold text-brand-deeper">{formatMnt(course.monthlyFee)}</p>
                  </div>
                  <div className="rounded-2xl bg-brand-deeper px-4 py-3 text-white">
                    <p className="text-[11px] font-medium text-emerald-100/60">Хичээл заах багш</p>
                    <p className="mt-0.5 truncate font-display text-[15px] font-bold text-brand-lime">{teacherName ?? "Товлогдох"}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section bg-white">
        <div className="container-wide grid gap-10 lg:grid-cols-[1.35fr_0.65fr]">
          <div>
            <p className="eyebrow">Сургалтын тухай</p>
            <h2 className="mt-3 font-display text-[26px] font-extrabold tracking-tight text-brand-deeper sm:text-[32px]">
              Хөтөлбөрийн <span className="text-gradient">танилцуулга</span>
            </h2>
            <div className="mt-5 space-y-4 text-[15px] leading-[1.9] text-slate-600">
              {course.description.split(/\n{2,}/).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            {course.scheduleText && (
              <div className="mt-8 rounded-[24px] border border-emerald-950/[0.06] bg-brand-cream/70 p-5 sm:p-6">
                <p className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-emerald-800">
                  <CalendarDays className="h-4 w-4" /> Хичээлийн хуваарь
                </p>
                <p className="mt-2 text-[15px] font-medium leading-relaxed text-brand-deeper">{course.scheduleText}</p>
              </div>
            )}

            {scheduleEntries.length > 0 && (
              <div className="mt-8">
                <h3 className="font-display text-[20px] font-bold text-brand-deeper">Одоогийн бүлгүүдийн цагийн хуваарь</h3>
                <div className="table-shell mt-4">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Бүлэг</th>
                        <th>Өдөр</th>
                        <th>Цаг</th>
                        <th>Танхим</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scheduleEntries.flatMap((entry) =>
                        entry.slots.map((slot, idx) => (
                          <tr key={`${entry.name}-${slot.day}-${slot.start}`}>
                            <td className="font-semibold text-brand-deeper">{idx === 0 ? entry.name : ""}</td>
                            <td>{WEEKDAYS.find((w) => w.value === slot.day)?.label ?? "—"}</td>
                            <td className="font-mono text-[13px]">{slot.start}–{slot.end}</td>
                            <td>{slot.room || "—"}</td>
                          </tr>
                        )),
                      )}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2.5 text-xs text-slate-400">* Цагийн хуваарь улирал, бүлгийн бүрдлээс хамаарч өөрчлөгдөж болно. Бүртгэлийн үед нарийн мэдээлнэ.</p>
              </div>
            )}
          </div>

          <aside className="space-y-5">
            <div className="rounded-[26px] border border-emerald-950/[0.07] bg-white p-6 shadow-soft">
              <h3 className="font-display text-[18px] font-bold text-brand-deeper">Сургалтын мэдээлэл</h3>
              <dl className="mt-4 space-y-3.5 text-[13.5px]">
                {[
                  { dt: "Ангилал", dd: course.category },
                  { dt: "Зорилтот нас / анги", dd: course.targetAge || "Тодорхойгүй" },
                  { dt: "Үргэлжлэх хугацаа", dd: course.duration || "Мэдээлэл нэмэгдэх болно" },
                  { dt: "Бүлгийн багтаамж", dd: `${course.capacity} хүртэл сурагч` },
                  { dt: "Сарын төлбөр", dd: formatMnt(course.monthlyFee) },
                ].map((item) => (
                  <div key={item.dt} className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                    <dt className="text-slate-500">{item.dt}</dt>
                    <dd className="text-right font-semibold text-brand-deeper">{item.dd}</dd>
                  </div>
                ))}
              </dl>
              <Link href={`/apply?course=${course.slug}`} className="mt-6 block">
                <Button className="w-full">Бүртгүүлэх <ArrowRight className="h-4 w-4" /></Button>
              </Link>
              <p className="mt-3 text-center text-[11.5px] text-slate-400">Эхний алхмыг өнөөдөр хийгээрэй</p>
            </div>

            {row.teacherId && teacherName && (
              <div className="rounded-[26px] border border-emerald-950/[0.07] bg-brand-deeper p-6 text-white">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-mint">Хичээл заах багш</p>
                <div className="mt-4 flex items-center gap-3.5">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 font-display text-[18px] font-extrabold text-brand-lime ring-1 ring-white/15">
                    {teacherName.replace(/[^А-Яа-яӨөҮүA-Za-z.]/g, "").slice(0, 2)}
                  </span>
                  <div>
                    <p className="font-display text-[18px] font-bold text-white">{teacherName}</p>
                    <p className="text-[12px] text-brand-mint">{row.teacherSpecialization || "Багш"}</p>
                  </div>
                </div>
                {row.teacherBio && <p className="mt-4 text-[13px] leading-[1.75] text-emerald-50/70">{row.teacherBio}</p>}
                <Link href="/teachers" className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand-lime hover:underline">
                  <GraduationCap className="h-4 w-4" /> Багш нарын тухай
                </Link>
              </div>
            )}

            <div className="rounded-[26px] border border-emerald-950/[0.07] bg-brand-cream/70 p-6">
              <p className="flex items-center gap-2 text-[13px] font-bold text-brand-deeper"><MapPin className="h-4 w-4 text-emerald-700" /> Байршил</p>
              <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">{SITE.locationFull}</p>
              <p className="mt-3 text-[13px] text-slate-500">Бүртгэл, зөвлөгөөний талаар <a href={SITE.phoneHref} className="font-semibold text-emerald-700">{SITE.phone}</a> дугаараар холбогдоорой.</p>
            </div>
          </aside>
        </div>
      </section>

      {related.length > 0 && (
        <section className="pb-20 md:pb-24">
          <div className="container-wide">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Бусад сургалт</p>
                <h2 className="mt-3 font-display text-[26px] font-extrabold tracking-tight text-brand-deeper sm:text-[32px]">Эдгээрийг ч үзээрэй</h2>
              </div>
              <Link href="/courses" className="hidden items-center gap-1.5 text-[13.5px] font-semibold text-emerald-700 hover:underline sm:inline-flex">
                Бүгдийг харах <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((c) => (
                <Link key={c.id} href={`/courses/${c.slug}`} className="card-surface card-hover group overflow-hidden rounded-[26px]">
                  <CourseCover category={c.category} compact className="rounded-t-[26px]" />
                  <div className="p-5">
                    <h3 className="font-display text-[18px] font-bold text-brand-deeper group-hover:text-emerald-700">{c.title}</h3>
                    <p className="mt-2 line-clamp-2 text-[13.5px] leading-relaxed text-slate-500">{c.summary}</p>
                    <p className="mt-4 flex items-center justify-between text-[13px]">
                      <span className="font-display text-[16px] font-extrabold text-brand-deeper">{formatMnt(c.monthlyFee)}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">Дэлгэрэнгүй <ArrowUpRight className="h-3.5 w-3.5" /></span>
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
