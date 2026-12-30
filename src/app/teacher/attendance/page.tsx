import Link from "next/link";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { CalendarCheck2, CalendarDays, Clock, History, Users } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireTeacherPage } from "@/lib/auth/session";
import { getTeacherClassIds, getTeacherClasses } from "@/lib/teacher-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { AttendanceForm } from "@/components/teacher/attendance-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { ATTENDANCE_COLORS, ATTENDANCE_LABELS } from "@/lib/constants";
import { addDaysISO, formatDate, formatDateShort, todayISO } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Ирц бүртгэх" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function TeacherAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; date?: string }>;
}) {
  const { teacher } = await requireTeacherPage();
  const params = await searchParams;
  const db = await getDb();
  const classIds = await getTeacherClassIds(teacher.id);
  const classes = await getTeacherClasses(teacher.id);
  const today = todayISO();

  const validClassIds = classes.map((c) => c.id);
  let selectedClassId = params.classId && UUID_RE.test(params.classId) && validClassIds.includes(params.classId) ? params.classId : "";
  if (!selectedClassId) selectedClassId = (classes.find((c) => c.status === "ACTIVE") ?? classes[0])?.id ?? "";
  const date = params.date && DATE_RE.test(params.date) && params.date <= today && params.date >= addDaysISO(today, -365) ? params.date : today;

  const selectedClass = classes.find((c) => c.id === selectedClassId);

  let roster: {
    studentId: string;
    lastName: string;
    firstName: string;
    code: string;
    grade: string;
  }[] = [];
  let existingSession: { id: string; topic: string | null } | null = null;
  let existingMap = new Map<string, { status: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED"; note: string; noteVisible: boolean }>();
  let recentSessions: { id: string; date: string; topic: string | null; present: number; total: number }[] = [];

  if (selectedClassId) {
    const [members, sessions, sessionRows] = await Promise.all([
      db
        .select({
          studentId: s.students.id,
          lastName: s.users.lastName,
          firstName: s.users.firstName,
          code: s.students.studentCode,
          grade: s.students.grade,
        })
        .from(s.classStudents)
        .innerJoin(s.students, eq(s.classStudents.studentId, s.students.id))
        .innerJoin(s.users, eq(s.students.userId, s.users.id))
        .where(and(eq(s.classStudents.classId, selectedClassId), eq(s.classStudents.status, "ACTIVE")))
        .orderBy(asc(s.users.lastName), asc(s.users.firstName)),
      db
        .select({
          id: s.attendanceSessions.id,
          date: s.attendanceSessions.date,
          topic: s.attendanceSessions.topic,
          present: s.attendanceSessions.id,
        })
        .from(s.attendanceSessions)
        .where(eq(s.attendanceSessions.classId, selectedClassId))
        .orderBy(desc(s.attendanceSessions.date))
        .limit(14),
      db
        .select({
          sessionId: s.attendance.sessionId,
          studentId: s.attendance.studentId,
          status: s.attendance.status,
          note: s.attendance.note,
          noteVisibleToStudent: s.attendance.noteVisibleToStudent,
        })
        .from(s.attendance)
        .innerJoin(s.attendanceSessions, eq(s.attendance.sessionId, s.attendanceSessions.id))
        .where(and(eq(s.attendanceSessions.classId, selectedClassId), eq(s.attendanceSessions.date, date))),
    ]);
    roster = members;
    const todaySession = await db
      .select({ id: s.attendanceSessions.id, topic: s.attendanceSessions.topic })
      .from(s.attendanceSessions)
      .where(and(eq(s.attendanceSessions.classId, selectedClassId), eq(s.attendanceSessions.date, date)))
      .limit(1);
    existingSession = todaySession[0] ?? null;
    if (todaySession[0]) {
      for (const r of sessionRows) {
        existingMap.set(r.studentId, {
          status: r.status,
          note: r.note ?? "",
          noteVisible: r.noteVisibleToStudent,
        });
      }
    } else {
      existingMap = new Map();
    }
    const counts = await db
      .select({ sessionId: s.attendance.sessionId, status: s.attendance.status })
      .from(s.attendance)
      .innerJoin(s.attendanceSessions, eq(s.attendance.sessionId, s.attendanceSessions.id))
      .where(eq(s.attendanceSessions.classId, selectedClassId));
    const countMap = new Map<string, { present: number; total: number }>();
    for (const c of counts) {
      const cur = countMap.get(c.sessionId) ?? { present: 0, total: 0 };
      cur.total++;
      if (c.status === "PRESENT" || c.status === "LATE") cur.present++;
      countMap.set(c.sessionId, cur);
    }
    recentSessions = sessions.slice(0, 12).map((x) => ({
      id: x.id,
      date: x.date,
      topic: x.topic,
      present: countMap.get(x.id)?.present ?? 0,
      total: countMap.get(x.id)?.total ?? 0,
    }));
  }

  const formRoster = roster.map((r) => {
    const ex = existingMap.get(r.studentId);
    return {
      studentId: r.studentId,
      name: fullName(r.lastName, r.firstName),
      code: r.code,
      grade: r.grade,
      initialStatus: ex?.status ?? ("PRESENT" as const),
      initialNote: ex?.note ?? "",
      initialNoteVisible: ex?.noteVisible ?? false,
    };
  });

  return (
    <>
      <PageHeading
        icon={CalendarCheck2}
        title="Ирц бүртгэх"
        description="Бүлэг, огноо сонгоод сурагчдын ирцийг тэмдэглэнэ. Өмнө бүртгэсэн ирцийг засах боломжтой бөгөөд өөрчлөлт бүр түүхэнд хадгалагдана."
      />

      {classIds.length === 0 ? (
        <SectionCard title="Танд бүлэг хуваарилагдаагүй байна">
          <p className="text-sm text-slate-500">Бүлэг хуваарилсны дараа ирц бүртгэх боломжтой болно. Захиргаатай холбогдоно уу.</p>
        </SectionCard>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Бүлэг" value={classes.length} icon={Users} tone="emerald" />
            <StatCard label="Сонгосон бүлгийн сурагч" value={roster.length} hint={selectedClass?.name} icon={Users} tone="sky" />
            <StatCard label="Бүртгэгдсэн хичээл" value={recentSessions.length} hint="Сүүлийн бүртгэлүүд" icon={History} tone="lime" />
          </div>

          <div className="mt-5">
            <SectionCard
              title={selectedClass ? `${selectedClass.name} — ${formatDate(date)}` : "Ирц"}
              description={
                existingSession
                  ? "Энэ өдрийн ирц бүртгэгдсэн байна. Зассаны дараа «Өөрчлөлт хадгалах» дарна уу."
                  : "Ирц хараахан бүртгэгдээгүй байна. Сурагчдын ирцийг тэмдэглээд хадгална уу."
              }
            >
              <form method="get" className="mb-5 grid gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-[1fr_200px_auto] sm:items-end">
                <div>
                  <label htmlFor="att-class" className="field-label">Бүлэг</label>
                  <Select id="att-class" name="classId" defaultValue={selectedClassId}>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} — {c.courseTitle}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label htmlFor="att-date" className="field-label">Огноо</label>
                  <input
                    id="att-date"
                    name="date"
                    type="date"
                    defaultValue={date}
                    max={today}
                    min={addDaysISO(today, -365)}
                    className="input-base"
                  />
                </div>
                <Button type="submit" className="h-10"><CalendarDays className="h-4 w-4" /> Сонгох</Button>
              </form>

              {selectedClass && (
                <AttendanceForm
                  key={`${selectedClassId}-${date}-${existingSession?.id ?? "new"}`}
                  classId={selectedClassId}
                  date={date}
                  className={selectedClass.name}
                  initialTopic={existingSession?.topic ?? ""}
                  roster={formRoster}
                  existingSession={Boolean(existingSession)}
                />
              )}
            </SectionCard>
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <SectionCard
              title="Сүүлийн ирцийн бүртгэлүүд"
              description={selectedClass ? `${selectedClass.name} бүлгийн сүүлийн 12 бүртгэл` : undefined}
              className="xl:col-span-2"
              bodyClassName="p-0 sm:p-0"
            >
              {recentSessions.length === 0 ? (
                <p className="px-6 py-12 text-center text-sm text-slate-500">Энэ бүлэгт ирцийн бүртгэл байхгүй байна.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Огноо</th>
                        <th>Сэдэв</th>
                        <th>Ирц</th>
                        <th className="text-right">Үйлдэл</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentSessions.map((rs) => {
                        const pct = rs.total ? Math.round((rs.present / rs.total) * 100) : 0;
                        return (
                          <tr key={rs.id}>
                            <td className="whitespace-nowrap font-medium text-slate-700">{formatDateShort(rs.date)}</td>
                            <td className="max-w-[240px] truncate text-[12.5px] text-slate-500">{rs.topic || "—"}</td>
                            <td>
                              <Badge variant={pct >= 90 ? "success" : pct >= 75 ? "warning" : "danger"}>
                                {rs.present}/{rs.total} · {pct}%
                              </Badge>
                            </td>
                            <td className="text-right">
                              <Link
                                href={`/teacher/attendance?classId=${selectedClassId}&date=${rs.date}`}
                                className="inline-flex h-8 items-center rounded-lg px-2.5 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-50"
                              >
                                Нээх / засах
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>

            <SectionCard title="Тэмдэглэгээний тайлбар">
              <ul className="space-y-2.5">
                {(["PRESENT", "LATE", "ABSENT", "EXCUSED"] as const).map((k) => (
                  <li key={k} className="flex items-start gap-2.5">
                    <span className={`inline-flex w-[68px] shrink-0 justify-center rounded-lg border px-2 py-1 text-[11.5px] font-bold ${ATTENDANCE_COLORS[k]}`}>
                      {ATTENDANCE_LABELS[k]}
                    </span>
                    <span className="text-[12.5px] leading-relaxed text-slate-500">
                      {k === "PRESENT" && "Хичээлд бүрэн оролцсон."}
                      {k === "LATE" && "Хоцорч ирсэн (10 минутын дараа)."}
                      {k === "ABSENT" && "Шалтгаангүй тасалсан."}
                      {k === "EXCUSED" && "Өвчтэй, чөлөөтэй зэрэг хүндэтгэх шалтгаантай."}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 rounded-xl bg-emerald-50/70 px-3.5 py-3 text-[12px] leading-relaxed text-emerald-900">
                <Clock className="mr-1 inline h-3.5 w-3.5" /> Сурагчид ирцийн өөрчлөлт болон «Сурагчид харагдуулах» тэмдэглэсэн тайлбарыг өөрийн portal дээр харна. Бүртгэл засах бүр аудит болон ирцийн түүхэнд үлдэнэ.
              </div>
            </SectionCard>
          </div>
        </>
      )}
    </>
  );
}
