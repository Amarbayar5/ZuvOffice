import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { CalendarCheck2, CheckCircle2, Clock, MessageSquare, XCircle } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireStudentPage } from "@/lib/auth/session";
import { getStudentClassIds, getStudentClasses } from "@/lib/student-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard, MiniBar } from "@/components/portal/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { ATTENDANCE_LABELS } from "@/lib/constants";
import { formatDateShort, formatPercent } from "@/lib/format";

export const metadata = { title: "Миний ирц" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS_BADGE: Record<string, "success" | "warning" | "danger" | "info"> = {
  PRESENT: "success",
  LATE: "warning",
  ABSENT: "danger",
  EXCUSED: "info",
};

export default async function StudentAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  const { student } = await requireStudentPage();
  const params = await searchParams;
  const db = await getDb();
  const classIds = await getStudentClassIds(student.id);
  const classes = await getStudentClasses(student.id);
  const selectedClassId = params.classId && UUID_RE.test(params.classId) && classIds.includes(params.classId) ? params.classId : "";

  const conds = [eq(s.attendance.studentId, student.id)];
  if (selectedClassId) conds.push(eq(s.attendanceSessions.classId, selectedClassId));

  const [rows, allRows] = await Promise.all([
    db
      .select({
        id: s.attendance.id,
        date: s.attendanceSessions.date,
        topic: s.attendanceSessions.topic,
        status: s.attendance.status,
        note: s.attendance.note,
        noteVisible: s.attendance.noteVisibleToStudent,
        className: s.classes.name,
        classId: s.classes.id,
      })
      .from(s.attendance)
      .innerJoin(s.attendanceSessions, eq(s.attendance.sessionId, s.attendanceSessions.id))
      .innerJoin(s.classes, eq(s.attendanceSessions.classId, s.classes.id))
      .where(and(...conds))
      .orderBy(desc(s.attendanceSessions.date))
      .limit(200),
    db
      .select({ status: s.attendance.status, classId: s.attendanceSessions.classId })
      .from(s.attendance)
      .innerJoin(s.attendanceSessions, eq(s.attendance.sessionId, s.attendanceSessions.id))
      .where(eq(s.attendance.studentId, student.id)),
  ]);

  const counts = { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 };
  for (const r of allRows) counts[r.status]++;
  const total = allRows.length;
  const ok = counts.PRESENT + counts.LATE;
  const rate = total ? (ok / total) * 100 : 0;

  const classRows = classes.length
    ? await Promise.all(
        classes.map(async (c) => {
          const my = allRows.filter((r) => r.classId === c.id);
          const cOk = my.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
          return { id: c.id, name: c.name, total: my.length, ok: cOk, rate: my.length ? (cOk / my.length) * 100 : 0 };
        }),
      )
    : [];

  return (
    <>
      <PageHeading
        icon={CalendarCheck2}
        title="Миний ирц"
        description="Хичээлүүдийн ирцийн бүртгэл. Багшийн «Сурагчид харагдуулах» гэж тэмдэглэсэн тайлбарыг эндээс харна."
      />

      {classIds.length === 0 ? (
        <SectionCard title="Ирцийн мэдээлэл байхгүй">
          <p className="text-sm text-slate-500">Та одоогоор ямар нэг бүлэгт бүртгэлгүй байна.</p>
        </SectionCard>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Ирцийн хувь" value={formatPercent(rate)} hint={`${ok}/${total} хичээл`} icon={CalendarCheck2} tone={rate >= 90 ? "emerald" : rate >= 75 ? "amber" : "rose"} />
            <StatCard label="Ирсэн" value={counts.PRESENT} icon={CheckCircle2} tone="emerald" hint={`Хоцорсон: ${counts.LATE}`} />
            <StatCard label="Тасалсан" value={counts.ABSENT} icon={XCircle} tone={counts.ABSENT > 0 ? "rose" : "emerald"} />
            <StatCard label="Чөлөөтэй" value={counts.EXCUSED} icon={Clock} tone="sky" />
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <div className="space-y-5 xl:col-span-2">
              <SectionCard title={`Ирцийн бүртгэл (${rows.length})`} bodyClassName="p-0 sm:p-0">
                <form method="get" className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-end sm:px-6">
                  <div className="flex-1">
                    <label htmlFor="att-class-filter" className="field-label">Хичээл</label>
                    <Select id="att-class-filter" name="classId" defaultValue={selectedClassId}>
                      <option value="">Бүх хичээл</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </Select>
                  </div>
                  <Button type="submit" size="sm" className="h-10">Шүүх</Button>
                  {selectedClassId && (
                    <Link href="/student/attendance" className="inline-flex h-10 items-center justify-center rounded-lg px-3 text-[12.5px] font-semibold text-slate-500 hover:bg-slate-100">Цэвэрлэх</Link>
                  )}
                </form>
                {rows.length === 0 ? (
                  <p className="px-6 py-12 text-center text-sm text-slate-500">Ирцийн бүртгэл олдсонгүй.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Огноо</th>
                          <th>Хичээл / сэдэв</th>
                          <th>Төлөв</th>
                          <th>Тайлбар</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.id}>
                            <td className="whitespace-nowrap font-medium text-slate-700">{formatDateShort(r.date)}</td>
                            <td>
                              <p className="text-[13px] font-medium text-slate-700">{r.className}</p>
                              {r.topic && <p className="text-[11.5px] text-slate-400">{r.topic}</p>}
                            </td>
                            <td>
                              <Badge variant={STATUS_BADGE[r.status] ?? "neutral"}>{ATTENDANCE_LABELS[r.status]}</Badge>
                            </td>
                            <td className="max-w-[260px]">
                              {r.noteVisible && r.note ? (
                                <p className="flex items-start gap-1.5 text-[12px] leading-relaxed text-slate-600">
                                  <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" /> {r.note}
                                </p>
                              ) : (
                                <span className="text-[11.5px] text-slate-300">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </SectionCard>
            </div>

            <SectionCard title="Хичээлүүдийн ирцийн хувь" description="Бүх бүртгэгдсэн хичээлээр">
              {classRows.length === 0 ? (
                <p className="text-sm text-slate-500">Мэдээлэл байхгүй.</p>
              ) : (
                <ul className="space-y-3.5">
                  {classRows.map((c) => (
                    <li key={c.id}>
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-[12.5px]">
                        <Link href={`/student/attendance?classId=${c.id}`} className="truncate font-semibold text-slate-700 hover:text-emerald-700">{c.name}</Link>
                        <span className="shrink-0 tabular-nums text-slate-500">{c.total ? `${formatPercent(c.rate)} · ${c.ok}/${c.total}` : "—"}</span>
                      </div>
                      <MiniBar value={c.rate} tone={c.rate >= 90 ? "emerald" : c.rate >= 75 ? "amber" : "rose"} />
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4 rounded-xl bg-emerald-50/70 px-3.5 py-3 text-[12px] leading-relaxed text-emerald-900">
                Хэрэв ирцийн бүртгэлд алдаа байгаа гэж үзвэл багштаа эсвэл захиргааны 8806 2134 дугаарт холбогдоно уу. Ирцийн засвар бүр түүхэнд хадгалагдана.
              </div>
            </SectionCard>
          </div>
        </>
      )}
    </>
  );
}
