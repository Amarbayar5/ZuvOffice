import Link from "next/link";
import { and, count, desc, eq, gte, isNull, ne, sql } from "drizzle-orm";
import { CalendarCheck2, CalendarDays, CheckCircle2, Clock, Download, Pencil, XCircle } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { ModalForm } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { adminUpdateAttendanceAction } from "@/app/actions/admin-academics";
import { ATTENDANCE_COLORS, ATTENDANCE_LABELS } from "@/lib/constants";
import { addDaysISO, formatDate, formatDateShort, formatPercent, todayISO } from "@/lib/format";
import { fullName, initials } from "@/lib/utils";

export const metadata = { title: "Ирц" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; date?: string }>;
}) {
  await requireRolePage("ADMIN");
  const params = await searchParams;
  const db = await getDb();
  const today = todayISO();

  const classes = await db
    .select({
      id: s.classes.id,
      name: s.classes.name,
      room: s.classes.room,
      courseTitle: s.courses.title,
      teacherLast: s.users.lastName,
      teacherFirst: s.users.firstName,
    })
    .from(s.classes)
    .innerJoin(s.courses, eq(s.classes.courseId, s.courses.id))
    .leftJoin(s.teachers, eq(s.classes.teacherId, s.teachers.id))
    .leftJoin(s.users, eq(s.teachers.userId, s.users.id))
    .where(and(isNull(s.classes.deletedAt), ne(s.classes.status, "ARCHIVED")))
    .orderBy(sql`${s.classes.name} asc`);

  const filterClassId = params.classId && UUID_RE.test(params.classId) && classes.some((c) => c.id === params.classId) ? params.classId : "";
  const selectedClassId = filterClassId || classes[0]?.id || "";
  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const selectedDate = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "") ? (params.date as string) : today;

  const days30 = addDaysISO(today, -30);

  const [recentSessions, statRows, selectedSessionRows, monthSessions] = await Promise.all([
    db
      .select({
        id: s.attendanceSessions.id,
        classId: s.attendanceSessions.classId,
        date: s.attendanceSessions.date,
        topic: s.attendanceSessions.topic,
        updatedAt: s.attendanceSessions.updatedAt,
        className: s.classes.name,
        takenByLast: s.users.lastName,
        takenByFirst: s.users.firstName,
        total: count(s.attendance.id),
        present: sql<number>`sum(case when ${s.attendance.status} in ('PRESENT','LATE') then 1 else 0 end)`,
      })
      .from(s.attendanceSessions)
      .innerJoin(s.classes, eq(s.attendanceSessions.classId, s.classes.id))
      .innerJoin(s.users, eq(s.attendanceSessions.takenById, s.users.id))
      .leftJoin(s.attendance, eq(s.attendance.sessionId, s.attendanceSessions.id))
      .where(filterClassId ? eq(s.attendanceSessions.classId, filterClassId) : undefined)
      .groupBy(s.attendanceSessions.id, s.classes.name, s.users.lastName, s.users.firstName)
      .orderBy(desc(s.attendanceSessions.date), desc(s.attendanceSessions.createdAt))
      .limit(15),
    db
      .select({ status: s.attendance.status, v: count() })
      .from(s.attendance)
      .innerJoin(s.attendanceSessions, eq(s.attendance.sessionId, s.attendanceSessions.id))
      .where(gte(s.attendanceSessions.date, days30))
      .groupBy(s.attendance.status),
    selectedClassId
      ? db
          .select()
          .from(s.attendanceSessions)
          .where(and(eq(s.attendanceSessions.classId, selectedClassId), eq(s.attendanceSessions.date, selectedDate)))
          .limit(1)
      : Promise.resolve([]),
    db.select({ v: count() }).from(s.attendanceSessions).where(gte(s.attendanceSessions.date, days30)),
  ]);

  const session = selectedSessionRows[0];
  const roster = session
    ? await db
        .select({
          attendanceId: s.attendance.id,
          status: s.attendance.status,
          note: s.attendance.note,
          noteVisible: s.attendance.noteVisibleToStudent,
          updatedAt: s.attendance.updatedAt,
          studentId: s.students.id,
          code: s.students.studentCode,
          lastName: s.users.lastName,
          firstName: s.users.firstName,
          grade: s.students.grade,
        })
        .from(s.attendance)
        .innerJoin(s.students, eq(s.attendance.studentId, s.students.id))
        .innerJoin(s.users, eq(s.students.userId, s.users.id))
        .where(eq(s.attendance.sessionId, session.id))
        .orderBy(sql`${s.users.lastName} asc`)
    : [];

  const sumStatus = (st: string) => Number(statRows.find((r) => r.status === st)?.v ?? 0);
  const present = sumStatus("PRESENT");
  const late = sumStatus("LATE");
  const absent = sumStatus("ABSENT");
  const excused = sumStatus("EXCUSED");
  const totalMarked = present + late + absent + excused;
  const rate = totalMarked ? ((present + late) / totalMarked) * 100 : 0;

  const exportHref = `/api/export?type=attendance${filterClassId ? `&classId=${filterClassId}` : ""}`;

  return (
    <>
      <PageHeading
        icon={CalendarCheck2}
        title="Ирцийн удирдлага"
        description="Багшдын бүртгэсэн ирцийг хянаж, шаардлагатай үед шалтгаантайгаар засварлана. Бүх засвар түүхэнд хадгалагдана."
        actions={
          <a href={exportHref} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-900/15 bg-white px-3.5 text-[13px] font-semibold text-brand-deeper hover:bg-emerald-50/60">
            <Download className="h-3.5 w-3.5" /> CSV татах
          </a>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ирцийн хувь (30 хоног)" value={formatPercent(rate)} hint={`${present + late}/${totalMarked} ирц`} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Ирсэн" value={present} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Хоцорсон / Чөлөөтэй" value={`${late} / ${excused}`} icon={Clock} tone="amber" />
        <StatCard label="Тасалсан" value={absent} hint={`${Number(monthSessions[0]?.v ?? 0)} хичээлийн бүртгэл`} icon={XCircle} tone="rose" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <SectionCard title="Хичээлийн ирц харах" description="Бүлэг болон огноо сонгоход тухайн өдрийн ирцийн бүртгэл харагдана.">
            <form method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Field label="Бүлэг" className="flex-1">
                <Select name="classId" defaultValue={selectedClassId}>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} — {c.courseTitle}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Огноо" className="sm:w-48">
                <Input type="date" name="date" defaultValue={selectedDate} />
              </Field>
              <Button type="submit" size="sm" className="h-10 sm:h-11">Харах</Button>
            </form>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
              <span className="text-slate-400">Хурдан сонголт:</span>
              <Link href={`/admin/attendance?classId=${selectedClassId}&date=${today}`} className={`rounded-lg px-2.5 py-1 font-semibold ${selectedDate === today ? "bg-brand-dark text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Өнөөдөр</Link>
              <Link href={`/admin/attendance?classId=${selectedClassId}&date=${addDaysISO(today, -1)}`} className={`rounded-lg px-2.5 py-1 font-semibold ${selectedDate === addDaysISO(today, -1) ? "bg-brand-dark text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Өчигдөр</Link>
            </div>
          </SectionCard>

          <SectionCard
            title={session ? `${formatDate(selectedDate)} — ${selectedClass?.name ?? ""}` : `${formatDate(selectedDate)} — ирцийн бүртгэл`}
            description={
              session
                ? `Сэдэв: ${session.topic || "тэмдэглээгүй"} · Бүртгэсэн: ${selectedClass?.teacherLast ? `${selectedClass.teacherLast} ${selectedClass.teacherFirst}` : "багш"}`
                : "Энэ өдөр тухайн бүлэгт ирцийн бүртгэл үүсээгүй байна. Ирцийг тухайн бүлгийн багш порталаас бүртгэнэ."
            }
            bodyClassName="p-0 sm:p-0"
          >
            {!session ? (
              <div className="px-6 py-12 text-center">
                <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm text-slate-500">Сонгосон өдөр ирцийн бүртгэл байхгүй байна.</p>
                {recentSessions.length > 0 && (
                  <p className="mt-1 text-[12px] text-slate-400">Хажуугийн жагсаалтаас өөр хичээлийн өдөр сонгоно уу.</p>
                )}
              </div>
            ) : roster.length === 0 ? (
              <p className="px-6 py-12 text-center text-sm text-slate-500">Ирцийн мөр байхгүй байна.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Сурагч</th>
                      <th>Төлөв</th>
                      <th>Тэмдэглэл</th>
                      <th className="text-right">Үйлдэл</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.map((r) => (
                      <tr key={r.attendanceId}>
                        <td>
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-[10.5px] font-bold text-slate-600">{initials(r.firstName, r.lastName)}</span>
                            <div>
                              <p className="font-semibold text-slate-800">{fullName(r.lastName, r.firstName)}</p>
                              <p className="text-[11px] text-slate-400">{r.grade} · {r.code}</p>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold ${ATTENDANCE_COLORS[r.status]}`}>{ATTENDANCE_LABELS[r.status]}</span>
                        </td>
                        <td>
                          <p className="max-w-[220px] truncate text-[12.5px] text-slate-600">{r.note || "—"}</p>
                          {r.note && <p className="text-[10.5px] text-slate-400">{r.noteVisible ? "Сурагчид харагдана" : "Зөвхөн дотоод"}</p>}
                        </td>
                        <td className="text-right">
                          <ModalForm
                            trigger={<><Pencil className="h-3.5 w-3.5" /> Засах</>}
                            triggerVariant="ghost"
                            triggerSize="xs"
                            title="Ирцийн бүртгэл засах"
                            description={`${fullName(r.lastName, r.firstName)} · ${formatDate(selectedDate)}. Засвар түүх болон аудит бүртгэлд үлдэнэ.`}
                            action={adminUpdateAttendanceAction}
                            submitLabel="Хадгалах"
                            size="md"
                          >
                            <input type="hidden" name="attendanceId" value={r.attendanceId} />
                            <div className="grid gap-4 sm:grid-cols-2">
                              <Field label="Төлөв" required>
                                <Select name="status" required defaultValue={r.status}>
                                  <option value="PRESENT">Ирсэн</option>
                                  <option value="ABSENT">Тасалсан</option>
                                  <option value="LATE">Хоцорсон</option>
                                  <option value="EXCUSED">Чөлөөтэй</option>
                                </Select>
                              </Field>
                              <Field label="Тэмдэглэл">
                                <Input name="note" maxLength={300} defaultValue={r.note ?? ""} placeholder="Шалтгаан, тайлбар" />
                              </Field>
                              <label className="flex items-center gap-2.5 text-[13px] font-medium text-slate-700 sm:col-span-2">
                                <Checkbox name="noteVisible" defaultChecked={r.noteVisible} />
                                Тэмдэглэлийг сурагчид харах боломжтой болгох
                              </label>
                              <Field label="Засварын шалтгаан" required hint="Аудит бүртгэлд хадгалагдана." className="sm:col-span-2">
                                <Textarea name="reason" required minLength={2} maxLength={300} rows={2} placeholder="Жишээ: Багш ирцийг андуурахад зассан." />
                              </Field>
                            </div>
                          </ModalForm>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>

        <SectionCard title="Сүүлийн ирцийн бүртгэлүүд" description="Хамгийн сүүлд бүртгэгдсэн 15 хичээл" bodyClassName="p-0 sm:p-0">
          {recentSessions.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">Ирцийн бүртгэл байхгүй байна.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentSessions.map((r) => {
                const pct = Number(r.total) ? Math.round((Number(r.present) / Number(r.total)) * 100) : 0;
                const active = session && r.id === session.id;
                return (
                  <li key={r.id}>
                    <Link
                      href={`/admin/attendance?classId=${r.classId}&date=${r.date}`}
                      className={`block px-5 py-3 transition ${active ? "bg-emerald-50/70" : "hover:bg-slate-50"}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13px] font-semibold text-slate-800">{r.className}</p>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${pct >= 80 ? "bg-emerald-50 text-emerald-700" : pct >= 60 ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"}`}>{pct}%</span>
                      </div>
                      <p className="mt-0.5 text-[11.5px] text-slate-400">
                        {formatDateShort(r.date)} · {Number(r.present)}/{Number(r.total)} ирсэн · {r.takenByLast} {r.takenByFirst}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      <p className="mt-4 text-[12px] text-slate-400">Санамж: Шинэ ирцийг зөвхөн тухайн бүлгийн багш өөрийн порталаас бүртгэнэ. Захиргаа нь бүртгэгдсэн ирцийг шалтгаантайгаар засах эрхтэй бөгөөд өөрчлөлт бүр <code className="rounded bg-slate-100 px-1">attendance_history</code> болон аудит бүртгэлд хадгалагдана.</p>
    </>
  );
}
