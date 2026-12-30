import Link from "next/link";
import { asc, eq, inArray } from "drizzle-orm";
import { CalendarDays, Clock, MapPin, UserRound } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireStudentPage } from "@/lib/auth/session";
import { getStudentClassIds, getStudentClasses } from "@/lib/student-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { Badge } from "@/components/ui/badge";
import { WEEKDAYS } from "@/lib/constants";
import { formatDate, isoWeekday, todayISO } from "@/lib/format";
import { cn, fullName } from "@/lib/utils";

export const metadata = { title: "Хичээлийн хуваарь" };

export default async function StudentSchedulePage() {
  const { student } = await requireStudentPage();
  const db = await getDb();
  const classIds = await getStudentClassIds(student.id);
  const classes = await getStudentClasses(student.id);
  const today = todayISO();
  const todayWd = isoWeekday(today);

  const scheduleRows = classIds.length
    ? await db
        .select({
          id: s.schedules.id,
          classId: s.schedules.classId,
          dayOfWeek: s.schedules.dayOfWeek,
          startTime: s.schedules.startTime,
          endTime: s.schedules.endTime,
          room: s.schedules.room,
          className: s.classes.name,
          classStatus: s.classes.status,
          courseTitle: s.courses.title,
          teacherLast: s.users.lastName,
          teacherFirst: s.users.firstName,
        })
        .from(s.schedules)
        .innerJoin(s.classes, eq(s.schedules.classId, s.classes.id))
        .innerJoin(s.courses, eq(s.classes.courseId, s.courses.id))
        .leftJoin(s.teachers, eq(s.classes.teacherId, s.teachers.id))
        .leftJoin(s.users, eq(s.teachers.userId, s.users.id))
        .where(inArray(s.schedules.classId, classIds))
        .orderBy(asc(s.schedules.dayOfWeek), asc(s.schedules.startTime))
    : [];

  const byDay = new Map<number, typeof scheduleRows>();
  for (const sc of scheduleRows) {
    const arr = byDay.get(sc.dayOfWeek) ?? [];
    arr.push(sc);
    byDay.set(sc.dayOfWeek, arr);
  }
  const todayRows = byDay.get(todayWd) ?? [];
  const studyDays = WEEKDAYS.filter((w) => (byDay.get(w.value) ?? []).length > 0).length;

  return (
    <>
      <PageHeading
        icon={CalendarDays}
        title="Хичээлийн хуваарь"
        description={`Миний бүлгүүдийн долоо хоногийн цагийн хуваарь. Өнөөдөр ${formatDate(today)} (${WEEKDAYS.find((w) => w.value === todayWd)?.label} гараг).`}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Долоо хоногийн хичээл" value={scheduleRows.length} hint={`${studyDays} өдөрт`} icon={CalendarDays} tone="emerald" />
        <StatCard label="Өнөөдрийн хичээл" value={todayRows.length} icon={Clock} tone="sky" />
        <StatCard label="Бүлэг" value={classes.length} icon={MapPin} tone="lime" />
      </div>

      {scheduleRows.length === 0 ? (
        <SectionCard title="Хуваарь оруулаагүй байна" className="mt-5">
          <p className="text-sm text-slate-500">Танай бүлгүүдийн хичээлийн цаг хуваарийг захиргаанаас оруулсны дараа энд харагдана.</p>
        </SectionCard>
      ) : (
        <>
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {WEEKDAYS.slice(0, 7).map((w) => {
              const rows = byDay.get(w.value) ?? [];
              const isToday = w.value === todayWd;
              return (
                <section
                  key={w.value}
                  className={cn(
                    "rounded-2xl border bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]",
                    isToday ? "border-emerald-400 ring-2 ring-emerald-100" : "border-slate-200/80",
                  )}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-display text-[15px] font-bold text-brand-deeper">{w.label}</h2>
                    {isToday ? (
                      <Badge variant="success">Өнөөдөр</Badge>
                    ) : (
                      <span className="text-[11px] text-slate-400">{rows.length ? `${rows.length} хичээл` : "—"}</span>
                    )}
                  </div>
                  {rows.length === 0 ? (
                    <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-[12px] text-slate-400">Хичээл байхгүй</p>
                  ) : (
                    <ul className="space-y-2.5">
                      {rows.map((r) => (
                        <li key={r.id} className={cn("rounded-xl border p-3", r.classStatus === "ACTIVE" ? "border-emerald-900/10 bg-emerald-50/50" : "border-slate-200 bg-slate-50 opacity-75")}>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-lg bg-brand-deeper px-2.5 py-1 text-[11.5px] font-bold text-brand-lime">
                              <Clock className="h-3 w-3" /> {r.startTime}–{r.endTime}
                            </span>
                            {r.classStatus !== "ACTIVE" && <Badge variant="neutral">Идэвхгүй</Badge>}
                          </div>
                          <Link href="/student/my-classes" className="mt-2 block text-[13.5px] font-semibold text-slate-800 hover:text-emerald-700">{r.className}</Link>
                          <p className="text-[11.5px] text-slate-500">{r.courseTitle}</p>
                          <div className="mt-1.5 space-y-0.5 text-[11.5px] text-slate-500">
                            <p className="flex items-center gap-1.5">
                              <MapPin className="h-3 w-3 text-slate-400" /> {r.room ? `${r.room} танхим` : "Танхим заагаагүй"}
                            </p>
                            {r.teacherLast && (
                              <p className="flex items-center gap-1.5">
                                <UserRound className="h-3 w-3 text-slate-400" /> {fullName(r.teacherLast, r.teacherFirst ?? "")}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
          <p className="mt-4 text-[12px] text-slate-400">
            Хуваарьт өөрчлөлт гарсан тохиолдолд захиргаанаас мэдэгдэл ирнэ. Асуух зүйл байвал 8806 2134 дугаарт холбогдоно уу.
          </p>
        </>
      )}
    </>
  );
}
