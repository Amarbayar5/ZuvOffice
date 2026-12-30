import Link from "next/link";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { BookOpen, CalendarDays, Clock, MapPin, UserRound } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireStudentPage } from "@/lib/auth/session";
import { getStudentClassIds, getStudentClasses } from "@/lib/student-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard, MiniBar } from "@/components/portal/ui";
import { Badge } from "@/components/ui/badge";
import { CLASS_STATUS_LABELS, WEEKDAYS } from "@/lib/constants";
import { formatDate, formatPercent, gradeBand } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Миний хичээлүүд" };

export default async function StudentMyClassesPage() {
  const { student } = await requireStudentPage();
  const db = await getDb();
  const classIds = await getStudentClassIds(student.id);
  const classes = await getStudentClasses(student.id);

  const [scheduleRows, attRows, gradeRows] = await Promise.all([
    classIds.length
      ? db.select().from(s.schedules).where(inArray(s.schedules.classId, classIds)).orderBy(asc(s.schedules.dayOfWeek), asc(s.schedules.startTime))
      : Promise.resolve([]),
    classIds.length
      ? db
          .select({ classId: s.attendanceSessions.classId, status: s.attendance.status })
          .from(s.attendance)
          .innerJoin(s.attendanceSessions, eq(s.attendance.sessionId, s.attendanceSessions.id))
          .where(eq(s.attendance.studentId, student.id))
      : Promise.resolve([]),
    classIds.length
      ? db
          .select({ classId: s.grades.classId, avgPct: sql<string>`coalesce(avg(case when ${s.grades.maxScore} > 0 then (${s.grades.score} / ${s.grades.maxScore}) * 100 else 0 end), 0)`, v: sql<number>`count(*)` })
          .from(s.grades)
          .where(eq(s.grades.studentId, student.id))
          .groupBy(s.grades.classId)
      : Promise.resolve([]),
  ]);

  const scheduleMap = new Map<string, typeof scheduleRows>();
  for (const sc of scheduleRows) {
    const arr = scheduleMap.get(sc.classId) ?? [];
    arr.push(sc);
    scheduleMap.set(sc.classId, arr);
  }
  const gradeMap = new Map(gradeRows.map((g) => [g.classId, { avg: Number(g.avgPct), count: Number(g.v) }]));

  const active = classes.filter((c) => c.status === "ACTIVE");

  return (
    <>
      <PageHeading
        icon={BookOpen}
        title="Миний хичээлүүд"
        description="Таны бүртгэлтэй бүлгүүд, багш, хичээлийн цаг, ирц болон дүнгийн товч мэдээлэл."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Миний бүлэг" value={classes.length} hint={`Идэвхтэй: ${active.length}`} icon={BookOpen} tone="emerald" />
        <StatCard label="Долоо хоногийн хичээл" value={scheduleRows.length} hint="Нийт давтамж" icon={CalendarDays} tone="sky" />
        <StatCard label="Үнэлгээтэй бүлэг" value={[...gradeMap.values()].filter((g) => g.count > 0).length} icon={BookOpen} tone="lime" />
      </div>

      {classes.length === 0 ? (
        <SectionCard title="Та одоогоор ямар нэг бүлэгт бүртгэлгүй байна" className="mt-5">
          <p className="text-sm text-slate-500">Бүлэгт бүртгүүлсний дараа хичээл, даалгавар, дүн энд харагдана. Асуух зүйл байвал захиргааны 8806 2134 дугаарт холбогдоно уу.</p>
        </SectionCard>
      ) : (
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {classes.map((c) => {
            const teacher = c.teacherLast ? fullName(c.teacherLast, c.teacherFirst ?? "") : null;
            const scs = scheduleMap.get(c.id) ?? [];
            const myAtt = attRows.filter((a) => a.classId === c.id);
            const attRate = myAtt.length ? (myAtt.filter((a) => a.status === "PRESENT" || a.status === "LATE").length / myAtt.length) * 100 : 0;
            const gr = gradeMap.get(c.id);
            const band = gr && gr.count > 0 ? gradeBand(gr.avg) : null;
            const isEnded = c.status === "COMPLETED" || c.status === "ARCHIVED";
            return (
              <article key={c.id} className={`flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${isEnded ? "opacity-80" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge variant={c.status === "ACTIVE" ? "success" : c.status === "UPCOMING" ? "info" : "neutral"}>{CLASS_STATUS_LABELS[c.status]}</Badge>
                      <Badge variant="outline">{c.courseCategory}</Badge>
                    </div>
                    <h2 className="font-display text-[18px] font-bold text-brand-deeper">{c.name}</h2>
                    <p className="mt-0.5 text-[12.5px] text-slate-500">{c.courseTitle}{c.courseDuration ? ` · ${c.courseDuration}` : ""}</p>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                    <BookOpen className="h-5 w-5" />
                  </span>
                </div>

                <div className="mt-4 grid gap-2 rounded-2xl bg-slate-50/80 p-3.5 text-[12.5px] text-slate-600 sm:grid-cols-2">
                  <p className="flex items-start gap-2">
                    <UserRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>{teacher ? <>Багш: <strong className="font-semibold text-slate-700">{teacher}</strong>{c.teacherSpecialization ? ` · ${c.teacherSpecialization}` : ""}</> : "Багш томилогдоогүй"}</span>
                  </p>
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>{c.room ? `${c.room} танхим` : "Танхим заагаагүй"}</span>
                  </p>
                  <p className="flex items-start gap-2 sm:col-span-2">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>{c.startDate || c.endDate ? `${c.startDate ? formatDate(c.startDate, { short: true }) : "—"} – ${c.endDate ? formatDate(c.endDate, { short: true }) : "—"}` : "Хугацаа заагаагүй"}{c.scheduleNote ? ` · ${c.scheduleNote}` : ""}</span>
                  </p>
                </div>

                <div className="mt-4">
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><CalendarDays className="h-3.5 w-3.5" /> Хичээлийн цаг</p>
                  {scs.length === 0 ? (
                    <p className="text-[12px] text-slate-400">Цаг хуваарь оруулаагүй байна.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {scs.map((sc) => (
                        <span key={sc.id} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-900/10 bg-emerald-50/60 px-2.5 py-1 text-[11.5px] font-medium text-emerald-900">
                          <strong>{WEEKDAYS.find((w) => w.value === sc.dayOfWeek)?.label}</strong> {sc.startTime}–{sc.endTime}{sc.room ? ` · ${sc.room}` : ""}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[12px]">
                      <span className="text-slate-500">Миний ирц</span>
                      <span className="font-semibold tabular-nums text-slate-700">{myAtt.length ? `${formatPercent(attRate)} (${myAtt.length})` : "—"}</span>
                    </div>
                    <MiniBar value={attRate} tone={attRate >= 90 ? "emerald" : attRate >= 75 ? "amber" : "rose"} />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[12px]">
                      <span className="text-slate-500">Дундаж амжилт</span>
                      <span className="font-semibold tabular-nums text-slate-700">{gr && gr.count > 0 ? `${formatPercent(gr.avg, 1)} · ${band?.label}` : "—"}</span>
                    </div>
                    <MiniBar value={gr?.avg ?? 0} tone={(gr?.avg ?? 0) >= 80 ? "emerald" : (gr?.avg ?? 0) >= 60 ? "amber" : "rose"} />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-1.5">
                  <Link href={`/student/attendance?classId=${c.id}`} className="rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-100">Ирц харах</Link>
                  <Link href={`/student/grades?classId=${c.id}`} className="rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-100">Дүн харах</Link>
                  <Link href="/student/homework" className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-100">Даалгавар</Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
