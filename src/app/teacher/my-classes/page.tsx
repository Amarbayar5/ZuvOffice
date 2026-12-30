import Link from "next/link";
import { and, asc, count, eq, inArray } from "drizzle-orm";
import { ArrowRight, CalendarCheck2, CalendarDays, Clock, Layers, MapPin, Users } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireTeacherPage } from "@/lib/auth/session";
import { getTeacherClassIds } from "@/lib/teacher-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard, MiniBar } from "@/components/portal/ui";
import { Badge } from "@/components/ui/badge";
import { CLASS_STATUS_LABELS, WEEKDAYS } from "@/lib/constants";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Миний бүлгүүд" };

export default async function TeacherMyClassesPage() {
  const { teacher } = await requireTeacherPage();
  const db = await getDb();
  const classIds = await getTeacherClassIds(teacher.id);

  const [classes, memberRows, scheduleRows] = await Promise.all([
    classIds.length
      ? db
          .select({
            id: s.classes.id,
            name: s.classes.name,
            code: s.classes.code,
            room: s.classes.room,
            capacity: s.classes.capacity,
            status: s.classes.status,
            scheduleNote: s.classes.scheduleNote,
            startDate: s.classes.startDate,
            endDate: s.classes.endDate,
            courseTitle: s.courses.title,
            courseCategory: s.courses.category,
            courseDuration: s.courses.duration,
          })
          .from(s.classes)
          .innerJoin(s.courses, eq(s.classes.courseId, s.courses.id))
          .where(inArray(s.classes.id, classIds))
          .orderBy(asc(s.classes.name))
      : Promise.resolve([]),
    classIds.length
      ? db.select({ classId: s.classStudents.classId, v: count() }).from(s.classStudents).where(and(inArray(s.classStudents.classId, classIds), eq(s.classStudents.status, "ACTIVE"))).groupBy(s.classStudents.classId)
      : Promise.resolve([]),
    classIds.length
      ? db.select().from(s.schedules).where(inArray(s.schedules.classId, classIds)).orderBy(asc(s.schedules.dayOfWeek), asc(s.schedules.startTime))
      : Promise.resolve([]),
  ]);

  const memberMap = new Map(memberRows.map((m) => [m.classId, Number(m.v)]));
  const scheduleMap = new Map<string, typeof scheduleRows>();
  for (const sc of scheduleRows) {
    const arr = scheduleMap.get(sc.classId) ?? [];
    arr.push(sc);
    scheduleMap.set(sc.classId, arr);
  }
  const active = classes.filter((c) => c.status === "ACTIVE");

  return (
    <>
      <PageHeading
        icon={Layers}
        title="Миний бүлгүүд"
        description="Танд хариуцсан бүлгүүд, сурагчдын бүрэлдэхүүн, хичээлийн цагийн хуваарь. Бүлэг сонгож ирц бүртгэх, дүн оруулах боломжтой."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Нийт бүлэг" value={classes.length} hint={`Идэвхтэй: ${active.length}`} icon={Layers} tone="emerald" />
        <StatCard label="Нийт сурагч" value={memberRows.reduce((sum, m) => sum + Number(m.v), 0)} hint="Идэвхтэй гишүүд" icon={Users} tone="sky" />
        <StatCard label="Долоо хоногийн цаг" value={scheduleRows.length} hint="Нийт давтамж" icon={CalendarDays} tone="lime" />
      </div>

      {classes.length === 0 ? (
        <SectionCard title="Танд бүлэг хуваарилагдаагүй байна" className="mt-5">
          <p className="text-sm text-slate-500">Бүлэг, сурагчдын мэдээллийг захиргаанаас хуваарилсны дараа энд харагдана. Асуух зүйл байвал захиргаатай холбогдоно уу.</p>
        </SectionCard>
      ) : (
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {classes.map((c) => {
            const members = memberMap.get(c.id) ?? 0;
            const percent = Math.min(100, Math.round((members / Math.max(1, c.capacity)) * 100));
            const scs = scheduleMap.get(c.id) ?? [];
            const isArchived = c.status === "ARCHIVED" || c.status === "COMPLETED";
            return (
              <article key={c.id} className={`flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${isArchived ? "opacity-75" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge variant={c.status === "ACTIVE" ? "success" : c.status === "UPCOMING" ? "info" : "neutral"}>{CLASS_STATUS_LABELS[c.status]}</Badge>
                      <Badge variant="outline">{c.courseCategory}</Badge>
                    </div>
                    <h2 className="font-display text-[18px] font-bold text-brand-deeper">{c.name}</h2>
                    <p className="mt-0.5 text-[12.5px] text-slate-500">{c.courseTitle} · <span className="font-mono">{c.code}</span></p>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                    <Users className="h-5 w-5" />
                  </span>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-[12px]">
                    <span className="text-slate-500">Сурагчдын тоо</span>
                    <span className="font-semibold tabular-nums text-slate-700">{members} / {c.capacity}</span>
                  </div>
                  <MiniBar value={percent} tone={percent >= 90 ? "amber" : "emerald"} />
                </div>

                <div className="mt-4 grid gap-2 rounded-2xl bg-slate-50/80 p-3.5 text-[12.5px] text-slate-600 sm:grid-cols-2">
                  <p className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>{c.room ? `${c.room} танхим` : "Танхим заагаагүй"}{c.courseDuration ? ` · ${c.courseDuration}` : ""}</span>
                  </p>
                  <p className="flex items-start gap-1.5">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>{c.startDate || c.endDate ? `${c.startDate ? formatDate(c.startDate, { short: true }) : "—"} – ${c.endDate ? formatDate(c.endDate, { short: true }) : "—"}` : "Хугацаа заагаагүй"}</span>
                  </p>
                  {c.scheduleNote && <p className="sm:col-span-2 text-slate-500">{c.scheduleNote}</p>}
                </div>

                <div className="mt-4">
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><CalendarDays className="h-3.5 w-3.5" /> Хичээлийн цаг</p>
                  {scs.length === 0 ? (
                    <p className="text-[12px] text-slate-400">Цаг хуваарь оруулаагүй. Захиргаанаас нэмүүлнэ үү.</p>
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

                {!isArchived && (
                  <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
                    <Link href={`/teacher/students?classId=${c.id}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-semibold text-slate-600 hover:bg-slate-100">
                      <Users className="h-3.5 w-3.5" /> Сурагчид
                    </Link>
                    <Link href={`/teacher/grades?classId=${c.id}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-semibold text-slate-600 hover:bg-slate-100">
                      Дүн
                    </Link>
                    <Link href={`/teacher/attendance?classId=${c.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-dark px-3.5 text-[12.5px] font-semibold text-white hover:bg-brand-deeper">
                      <CalendarCheck2 className="h-3.5 w-3.5" /> Ирц бүртгэх <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
