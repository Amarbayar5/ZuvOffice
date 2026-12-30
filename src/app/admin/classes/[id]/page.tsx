import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, inArray, isNull, ne, notInArray, sql } from "drizzle-orm";
import {
  ArrowLeft,
  CalendarCheck2,
  CalendarDays,
  ClipboardList,
  Clock,
  GraduationCap,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard, MiniBar } from "@/components/portal/ui";
import { ModalForm, InlineAction } from "@/components/portal/action-form";
import { Field, Input, Select } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import {
  addClassStudentAction,
  addScheduleAction,
  deleteScheduleAction,
  removeClassStudentAction,
} from "@/app/actions/admin-academics";
import { ATTENDANCE_LABELS, CLASS_STATUS_LABELS, WEEKDAYS } from "@/lib/constants";
import { formatDate, formatDateShort, formatPercent } from "@/lib/format";
import { fullName, initials, shortName } from "@/lib/utils";

export const metadata = { title: "Бүлгийн дэлгэрэнгүй" };

export default async function AdminClassDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRolePage("ADMIN");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await getDb();

  const [cls] = await db
    .select({
      id: s.classes.id,
      name: s.classes.name,
      code: s.classes.code,
      room: s.classes.room,
      capacity: s.classes.capacity,
      scheduleNote: s.classes.scheduleNote,
      status: s.classes.status,
      startDate: s.classes.startDate,
      endDate: s.classes.endDate,
      courseId: s.classes.courseId,
      courseTitle: s.courses.title,
      courseSlug: s.courses.slug,
      courseCategory: s.courses.category,
      courseFee: s.courses.monthlyFee,
      teacherId: s.classes.teacherId,
      teacherLast: s.users.lastName,
      teacherFirst: s.users.firstName,
      academicYearName: s.academicYears.name,
    })
    .from(s.classes)
    .innerJoin(s.courses, eq(s.classes.courseId, s.courses.id))
    .leftJoin(s.teachers, eq(s.classes.teacherId, s.teachers.id))
    .leftJoin(s.users, eq(s.teachers.userId, s.users.id))
    .leftJoin(s.academicYears, eq(s.classes.academicYearId, s.academicYears.id))
    .where(eq(s.classes.id, id))
    .limit(1);

  if (!cls) notFound();

  const [members, schedules, sessions, assignments] = await Promise.all([
    db
      .select({
        id: s.classStudents.id,
        studentId: s.students.id,
        code: s.students.studentCode,
        grade: s.students.grade,
        status: s.classStudents.status,
        enrolledAt: s.classStudents.enrolledAt,
        lastName: s.users.lastName,
        firstName: s.users.firstName,
        email: s.users.email,
        phone: s.users.phone,
      })
      .from(s.classStudents)
      .innerJoin(s.students, eq(s.classStudents.studentId, s.students.id))
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .where(eq(s.classStudents.classId, id))
      .orderBy(asc(s.users.lastName), asc(s.users.firstName)),
    db.select().from(s.schedules).where(eq(s.schedules.classId, id)).orderBy(asc(s.schedules.dayOfWeek), asc(s.schedules.startTime)),
    db.select().from(s.attendanceSessions).where(eq(s.attendanceSessions.classId, id)).orderBy(desc(s.attendanceSessions.date)).limit(10),
    db
      .select({
        id: s.assignments.id,
        title: s.assignments.title,
        dueAt: s.assignments.dueAt,
        status: s.assignments.status,
        maxScore: s.assignments.maxScore,
      })
      .from(s.assignmentClasses)
      .innerJoin(s.assignments, eq(s.assignmentClasses.assignmentId, s.assignments.id))
      .where(eq(s.assignmentClasses.classId, id))
      .orderBy(desc(s.assignments.dueAt))
      .limit(6),
  ]);

  const activeMembers = members.filter((m) => m.status === "ACTIVE");
  const activeIds = activeMembers.map((m) => m.studentId);
  const candidates = await db
    .select({ id: s.students.id, code: s.students.studentCode, lastName: s.users.lastName, firstName: s.users.firstName, grade: s.students.grade })
    .from(s.students)
    .innerJoin(s.users, eq(s.students.userId, s.users.id))
    .where(
      activeIds.length
        ? and(isNull(s.students.deletedAt), eq(s.students.enrollmentStatus, "ACTIVE"), notInArray(s.students.id, activeIds))
        : and(isNull(s.students.deletedAt), eq(s.students.enrollmentStatus, "ACTIVE")),
    )
    .orderBy(asc(s.users.lastName), asc(s.users.firstName))
    .limit(300);

  // Attendance stats for these sessions
  const sessionIds = sessions.map((x) => x.id);
  const attRows = sessionIds.length
    ? await db.select({ sessionId: s.attendance.sessionId, status: s.attendance.status }).from(s.attendance).where(inArray(s.attendance.sessionId, sessionIds))
    : [];
  const present = attRows.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
  const attRate = attRows.length ? (present / attRows.length) * 100 : 0;
  const activeCount = activeMembers.length;
  const fillPercent = Math.min(100, Math.round((activeCount / Math.max(1, cls.capacity)) * 100));
  const canAdd = activeCount < cls.capacity;

  return (
    <>
      <Link href="/admin/classes" className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-500 transition hover:text-emerald-700">
        <ArrowLeft className="h-3.5 w-3.5" /> Бүх бүлэг
      </Link>

      <PageHeading
        icon={Users}
        title={cls.name}
        description={`${cls.courseTitle} · ${cls.code}${cls.teacherLast ? ` · Багш: ${shortName(cls.teacherLast, cls.teacherFirst)}` : " · Багш томилоогүй"}`}
        actions={
          <>
            <Link href="/admin/classes" className="inline-flex h-9 items-center rounded-lg border border-emerald-900/15 bg-white px-3.5 text-[13px] font-semibold text-brand-deeper hover:bg-emerald-50/60">
              Бүлгүүд рүү буцах
            </Link>
            {cls.status !== "ARCHIVED" && (
              <Link href={`/admin/attendance?classId=${cls.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-dark px-3.5 text-[13px] font-semibold text-white hover:bg-brand-deeper">
                <CalendarCheck2 className="h-3.5 w-3.5" /> Ирц харах
              </Link>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Идэвхтэй сурагч" value={`${activeCount} / ${cls.capacity}`} hint={activeCount >= cls.capacity ? "Багтаамж дүүрсэн" : `${cls.capacity - activeCount} сул`} icon={Users} tone="emerald" />
        <StatCard label="Ирцийн хувь" value={formatPercent(attRate)} hint={`Сүүлийн ${sessions.length} хичээл`} icon={CalendarCheck2} tone="sky" />
        <StatCard label="Хичээлийн цаг" value={schedules.length} hint={cls.room ? `Танхим: ${cls.room}` : "Танхим заагаагүй"} icon={CalendarDays} tone="lime" />
        <StatCard label="Даалгавар" value={assignments.length} hint="Сүүлийн 6" icon={ClipboardList} tone="violet" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <SectionCard title="Бүлгийн мэдээлэл" className="lg:col-span-1">
          <dl className="space-y-3 text-[13px]">
            <div className="flex items-start justify-between gap-3">
              <dt className="text-slate-500">Төлөв</dt>
              <dd><Badge variant={cls.status === "ACTIVE" ? "success" : cls.status === "UPCOMING" ? "info" : "neutral"}>{CLASS_STATUS_LABELS[cls.status]}</Badge></dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-slate-500">Сургалт</dt>
              <dd className="text-right font-medium text-slate-800">{cls.courseTitle}</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-slate-500">Ангилал</dt>
              <dd className="text-right text-slate-700">{cls.courseCategory}</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-slate-500">Сарын төлбөр</dt>
              <dd className="text-right font-medium text-slate-800">{Number(cls.courseFee).toLocaleString("en-US")}₮</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-slate-500">Хичээлийн жил</dt>
              <dd className="text-right text-slate-700">{cls.academicYearName ?? "—"}</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-slate-500">Хугацаа</dt>
              <dd className="text-right text-slate-700">{cls.startDate ? formatDate(cls.startDate) : "—"} — {cls.endDate ? formatDate(cls.endDate) : "—"}</dd>
            </div>
            {cls.scheduleNote && (
              <div className="rounded-xl bg-slate-50 px-3 py-2 text-[12.5px] text-slate-600">{cls.scheduleNote}</div>
            )}
          </dl>
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="text-slate-500">Багтаамжийн дүүргэлт</span>
              <span className="font-semibold tabular-nums text-slate-700">{fillPercent}%</span>
            </div>
            <MiniBar value={fillPercent} tone={fillPercent >= 90 ? "amber" : "emerald"} />
          </div>
        </SectionCard>

        <SectionCard
          title="Хичээлийн цагийн хуваарь"
          description="Цаг, танхим, багшийн давхцлыг сервер шалгана."
          className="lg:col-span-2"
          action={
            <ModalForm
              trigger={<><Plus className="h-3.5 w-3.5" /> Цаг нэмэх</>}
              title="Хичээлийн цаг нэмэх"
              description={`${cls.name} бүлэгт долоо хоногийн тогтмол цаг нэмнэ.`}
              action={addScheduleAction}
              submitLabel="Нэмэх"
              size="md"
            >
              <input type="hidden" name="classId" value={cls.id} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Гараг" required className="sm:col-span-2">
                  <Select name="dayOfWeek" required defaultValue="1">
                    {WEEKDAYS.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
                  </Select>
                </Field>
                <Field label="Эхлэх цаг" required>
                  <Input name="startTime" type="time" required defaultValue="17:00" />
                </Field>
                <Field label="Дуусах цаг" required>
                  <Input name="endTime" type="time" required defaultValue="18:30" />
                </Field>
                <Field label="Танхим" className="sm:col-span-2" hint={`Хоосон бол бүлгийн үндсэн танхим (${cls.room ?? "заагаагүй"}) хэрэглэгдэнэ.`}>
                  <Input name="room" maxLength={80} placeholder={cls.room ?? "201 тоот"} />
                </Field>
              </div>
            </ModalForm>
          }
          bodyClassName="p-0 sm:p-0"
        >
          {schedules.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-slate-500">Цаг хуваарь оруулаагүй байна. «Цаг нэмэх» товчоор эхлээрэй.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Гараг</th>
                    <th>Цаг</th>
                    <th>Танхим</th>
                    <th className="text-right">Үйлдэл</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((sc) => (
                    <tr key={sc.id}>
                      <td className="font-semibold text-slate-800">{WEEKDAYS.find((w) => w.value === sc.dayOfWeek)?.label}</td>
                      <td className="tabular-nums text-slate-700">{sc.startTime} – {sc.endTime}</td>
                      <td className="text-slate-600">{sc.room || cls.room || "—"}</td>
                      <td className="text-right">
                        <InlineAction action={deleteScheduleAction} fields={{ id: sc.id, classId: cls.id }} variant="ghost" size="xs" className="text-rose-600 hover:bg-rose-50" confirm="Энэ цагийг устгах уу?">
                          <Trash2 className="h-3.5 w-3.5" /> Устгах
                        </InlineAction>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>

      <div className="mt-5">
        <SectionCard
          title={`Бүлгийн сурагчид (${activeCount})`}
          description="Идэвхтэй гишүүд болон өмнөх гишүүнчлэл."
          action={
            <ModalForm
              trigger={<><UserPlus className="h-3.5 w-3.5" /> Сурагч нэмэх</>}
              title="Бүлэгт сурагч нэмэх"
              description={canAdd ? `Бүлэгт ${cls.capacity - activeCount} сул орон зай байна.` : "Бүлгийн багтаамж дүүрсэн байна."}
              action={addClassStudentAction}
              submitLabel="Нэмэх"
              triggerVariant="primary"
              size="md"
            >
              <input type="hidden" name="classId" value={cls.id} />
              <Field label="Сурагч" required hint={candidates.length === 0 ? "Нэмэх боломжтой идэвхтэй сурагч байхгүй." : undefined}>
                <Select name="studentId" required defaultValue="">
                  <option value="">Сурагч сонгоно уу</option>
                  {candidates.map((st) => (
                    <option key={st.id} value={st.id}>{fullName(st.lastName, st.firstName)} · {st.grade} · {st.code}</option>
                  ))}
                </Select>
              </Field>
            </ModalForm>
          }
          bodyClassName="p-0 sm:p-0"
        >
          {members.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-slate-500">Бүлэгт сурагч бүртгэгдээгүй байна.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Сурагч</th>
                    <th>Анги</th>
                    <th>Холбоо барих</th>
                    <th>Элссэн огноо</th>
                    <th>Төлөв</th>
                    <th className="text-right">Үйлдэл</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id} className={m.status !== "ACTIVE" ? "opacity-60" : ""}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-[10.5px] font-bold text-emerald-700">{initials(m.firstName, m.lastName)}</span>
                          <div>
                            <p className="font-semibold text-slate-800">{fullName(m.lastName, m.firstName)}</p>
                            <p className="font-mono text-[11px] text-slate-400">{m.code}</p>
                          </div>
                        </div>
                      </td>
                      <td className="text-slate-600">{m.grade}</td>
                      <td>
                        <p className="text-[12.5px] text-slate-600">{m.email}</p>
                        <p className="text-[11.5px] text-slate-400">{m.phone ?? "Утасгүй"}</p>
                      </td>
                      <td className="text-[12.5px] text-slate-500">{formatDateShort(m.enrolledAt)}</td>
                      <td>
                        <Badge variant={m.status === "ACTIVE" ? "success" : m.status === "COMPLETED" ? "info" : "neutral"}>
                          {m.status === "ACTIVE" ? "Идэвхтэй" : m.status === "COMPLETED" ? "Төгссөн" : m.status === "DROPPED" ? "Гарсан" : "Шилжин явсан"}
                        </Badge>
                      </td>
                      <td className="text-right">
                        {m.status === "ACTIVE" && (
                          <InlineAction
                            action={removeClassStudentAction}
                            fields={{ classId: cls.id, studentId: m.studentId }}
                            variant="ghost"
                            size="xs"
                            className="text-rose-600 hover:bg-rose-50"
                            confirm={`${fullName(m.lastName, m.firstName)}-г бүлгээс хасах уу?`}
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Хасах
                          </InlineAction>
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

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <SectionCard
          title="Сүүлийн ирцийн хичээлүүд"
          bodyClassName="p-0 sm:p-0"
          action={<Link href={`/admin/attendance?classId=${cls.id}`} className="text-[12.5px] font-semibold text-emerald-700 hover:underline">Бүгд</Link>}
        >
          {sessions.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-slate-500">Ирцийн бүртгэл байхгүй.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {sessions.map((se) => {
                const rows = attRows.filter((a) => a.sessionId === se.id);
                const ok = rows.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
                return (
                  <li key={se.id}>
                    <Link href={`/admin/attendance?classId=${cls.id}&date=${se.date}`} className="flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-slate-50 sm:px-6">
                      <div>
                        <p className="text-[13px] font-semibold text-slate-800">{formatDate(se.date)}</p>
                        <p className="text-[11.5px] text-slate-400">{se.topic || "Сэдэвгүй"} · {ATTENDANCE_LABELS.PRESENT}: {ok}/{rows.length}</p>
                      </div>
                      <span className="text-[12px] font-semibold text-emerald-700">{rows.length ? Math.round((ok / rows.length) * 100) : 0}%</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Даалгаврууд" bodyClassName="p-0 sm:p-0" action={<Link href="/admin/homework" className="text-[12.5px] font-semibold text-emerald-700 hover:underline">Бүгд</Link>}>
          {assignments.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-slate-500">Даалгавар байхгүй.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {assignments.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3 sm:px-6">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800">{a.title}</p>
                    <p className="text-[11.5px] text-slate-400">Хугацаа: {formatDate(a.dueAt)} · {a.maxScore} оноо</p>
                  </div>
                  <Badge variant={a.status === "PUBLISHED" ? "success" : a.status === "DRAFT" ? "warning" : "neutral"}>
                    {a.status === "PUBLISHED" ? "Нийтлэгдсэн" : a.status === "DRAFT" ? "Ноорог" : "Архив"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </>
  );
}
