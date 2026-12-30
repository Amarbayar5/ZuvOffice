import Link from "next/link";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { Award, CalendarDays, Filter, Pencil, Plus, Trash2, TrendingUp, Users } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireTeacherPage } from "@/lib/auth/session";
import { getTeacherClassIds, getTeacherClasses } from "@/lib/teacher-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard, MiniBar } from "@/components/portal/ui";
import { ModalForm } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createGradeAction, deleteGradeAction, updateGradeAction } from "@/app/actions/teacher";
import { ASSESSMENT_TYPE_LABELS } from "@/lib/constants";
import { formatDate, formatDateShort, formatPercent, gradeBand, todayISO } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Дүн бүртгэх" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function TeacherGradesPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; studentId?: string }>;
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
  const selectedClass = classes.find((c) => c.id === selectedClassId);

  const roster = selectedClassId
    ? await db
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
        .orderBy(asc(s.users.lastName), asc(s.users.firstName))
    : [];
  const selectedStudentId = params.studentId && UUID_RE.test(params.studentId) && roster.some((r) => r.studentId === params.studentId) ? params.studentId : "";

  const gradeConds = [inArray(s.grades.classId, selectedClassId ? [selectedClassId] : ["00000000-0000-0000-0000-000000000000"])];
  if (selectedStudentId) gradeConds.push(eq(s.grades.studentId, selectedStudentId));

  const [grades, studentSummary] = await Promise.all([
    db
      .select({
        id: s.grades.id,
        studentId: s.grades.studentId,
        assessmentTitle: s.grades.assessmentTitle,
        assessmentType: s.grades.assessmentType,
        score: s.grades.score,
        maxScore: s.grades.maxScore,
        weight: s.grades.weight,
        feedback: s.grades.feedback,
        assessedAt: s.grades.assessedAt,
        updatedAt: s.grades.updatedAt,
        studentLast: s.users.lastName,
        studentFirst: s.users.firstName,
      })
      .from(s.grades)
      .innerJoin(s.students, eq(s.students.id, s.grades.studentId))
      .innerJoin(s.users, eq(s.users.id, s.students.userId))
      .where(and(...gradeConds))
      .orderBy(desc(s.grades.assessedAt), desc(s.grades.createdAt))
      .limit(200),
    selectedClassId
      ? db
          .select({
            studentId: s.grades.studentId,
            avgPct: sql<string>`coalesce(avg(case when ${s.grades.maxScore} > 0 then (${s.grades.score} / ${s.grades.maxScore}) * 100 else 0 end), 0)`,
            count: sql<number>`count(*)`,
          })
          .from(s.grades)
          .where(eq(s.grades.classId, selectedClassId))
          .groupBy(s.grades.studentId)
      : Promise.resolve([]),
  ]);

  const summaryMap = new Map(studentSummary.map((r) => [r.studentId, { avg: Number(r.avgPct), count: Number(r.count) }]));
  const classAvg = studentSummary.length
    ? studentSummary.reduce((sum, r) => sum + Number(r.avgPct), 0) / studentSummary.length
    : 0;
  const allGradesCount = selectedClassId
    ? (await db.select({ v: sql<number>`count(*)` }).from(s.grades).where(eq(s.grades.classId, selectedClassId)))[0]?.v ?? 0
    : 0;

  const studentFields = (studentId?: string) => (
    <Field label="Сурагч" required>
      <Select name="studentId" required defaultValue={studentId ?? selectedStudentId ?? ""}>
        <option value="">Сурагч сонгоно уу</option>
        {roster.map((r) => (
          <option key={r.studentId} value={r.studentId}>
            {fullName(r.lastName, r.firstName)} · {r.grade} · {r.code}
          </option>
        ))}
      </Select>
    </Field>
  );

  const gradeFields = (g?: (typeof grades)[number]) => (
    <>
      {g && (
        <>
          <input type="hidden" name="id" value={g.id} />
          <input type="hidden" name="studentId" value={g.studentId} />
          <input type="hidden" name="classId" value={selectedClassId} />
        </>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Үнэлгээний нэр" required className="sm:col-span-2">
          <Input name="assessmentTitle" required maxLength={120} defaultValue={g?.assessmentTitle} placeholder="Жишээ: Unit 3 Quiz, Reading Task 1" />
        </Field>
        <Field label="Төрөл" required>
          <Select name="assessmentType" required defaultValue={g?.assessmentType ?? "QUIZ"}>
            {Object.entries(ASSESSMENT_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
        </Field>
        <Field label="Үнэлсэн огноо" required>
          <Input name="assessedAt" type="date" required max={today} defaultValue={g?.assessedAt ?? today} />
        </Field>
        <Field label="Оноо" required>
          <Input name="score" type="number" min={0} step="0.5" required defaultValue={g?.score} placeholder="85" />
        </Field>
        <Field label="Дээд оноо" required>
          <Input name="maxScore" type="number" min={1} max={1000} step="0.5" required defaultValue={g?.maxScore ?? 100} />
        </Field>
        <Field label="Жин (%)" hint="Дундаж тооцоход ашиглах жин.">
          <Input name="weight" type="number" min={1} max={100} step="1" defaultValue={g?.weight ?? 100} />
        </Field>
        <Field label="Сурагчид харагдах тайлбар">
          <Input name="feedback" maxLength={1000} defaultValue={g?.feedback ?? ""} placeholder="Сайн хийлээ! Дараа нь..." />
        </Field>
        {g && (
          <Field label="Засварын шалтгаан" required className="sm:col-span-2" hint="Засвар бүр түүх болон аудит бүртгэлд үлдэнэ. Заавал бичнэ үү.">
            <Input name="reason" required minLength={2} maxLength={300} placeholder="Жишээ: Оноо оруулахад техникийн алдаа гарсан, дахин шалгав." />
          </Field>
        )}
      </div>
    </>
  );

  return (
    <>
      <PageHeading
        icon={Award}
        title="Дүн бүртгэх"
        description="Бүлэг, сурагчаа сонгоод үнэлгээ бүртгэнэ. Дүн нэмэгдэх, засагдах бүр сурагчид мэдэгдэл очдог бөгөөд засвар бүр шалтгааны хамт түүхэнд хадгалагдана."
      />

      {classIds.length === 0 ? (
        <SectionCard title="Танд бүлэг хуваарилагдаагүй байна">
          <p className="text-sm text-slate-500">Бүлэг хуваарилсны дараа дүн бүртгэх боломжтой болно. Захиргаатай холбогдоно уу.</p>
        </SectionCard>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Бүлэг" value={classes.length} hint={selectedClass?.name} icon={Users} tone="emerald" />
            <StatCard label="Сурагчдын тоо" value={roster.length} hint="Сонгосон бүлэг" icon={Users} tone="sky" />
            <StatCard label="Нийт үнэлгээ" value={Number(allGradesCount)} icon={Award} tone="lime" />
            <StatCard label="Бүлгийн дундаж" value={formatPercent(classAvg, 1)} hint={`${studentSummary.length} сурагч`} icon={TrendingUp} tone={classAvg >= 80 ? "emerald" : classAvg >= 60 ? "amber" : "rose"} />
          </div>

          <div className="mt-5">
            <SectionCard
              title={selectedClass ? `${selectedClass.name} — үнэлгээнүүд` : "Үнэлгээнүүд"}
              description={
                selectedStudentId
                  ? "Сурагчаар шүүсэн байна. Бүх сурагчийн дүнг харах бол шүүлтийг цэвэрлэнэ үү."
                  : "Хамгийн сүүлд бүртгэгдсэн 200 үнэлгээ."
              }
              action={
                <ModalForm
                  trigger={<><Plus className="h-3.5 w-3.5" /> Дүн нэмэх</>}
                  triggerVariant="primary"
                  title="Шинэ үнэлгээ бүртгэх"
                  description={selectedClass ? `${selectedClass.name} · ${formatDate(today)}` : undefined}
                  action={createGradeAction}
                  submitLabel="Бүртгэх"
                  size="lg"
                >
                  <input type="hidden" name="classId" value={selectedClassId} />
                  {studentFields()}
                  {gradeFields()}
                </ModalForm>
              }
            >
              <form method="get" className="mb-5 grid gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <div>
                  <label htmlFor="gr-class" className="field-label">Бүлэг</label>
                  <Select id="gr-class" name="classId" defaultValue={selectedClassId}>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} — {c.courseTitle}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label htmlFor="gr-student" className="field-label">Сурагч</label>
                  <Select id="gr-student" name="studentId" defaultValue={selectedStudentId}>
                    <option value="">Бүх сурагч</option>
                    {roster.map((r) => (
                      <option key={r.studentId} value={r.studentId}>{fullName(r.lastName, r.firstName)}</option>
                    ))}
                  </Select>
                </div>
                <Button type="submit" className="h-10"><Filter className="h-4 w-4" /> Шүүх</Button>
              </form>

              {roster.length > 0 && (
                <div className="mb-5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                  <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <TrendingUp className="h-3.5 w-3.5" /> Сурагчдын дундаж амжилт
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                    {roster.map((r) => {
                      const sum = summaryMap.get(r.studentId);
                      const avg = sum?.avg ?? 0;
                      const band = gradeBand(avg);
                      return (
                        <Link
                          key={r.studentId}
                          href={`/teacher/grades?classId=${selectedClassId}&studentId=${r.studentId}`}
                          className={`rounded-xl border bg-white px-3 py-2.5 transition hover:border-emerald-300 ${selectedStudentId === r.studentId ? "border-emerald-400 ring-2 ring-emerald-100" : "border-slate-200/70"}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[12.5px] font-semibold text-slate-800">{fullName(r.lastName, r.firstName)}</span>
                            {sum ? (
                              <span className="shrink-0 text-[12px] font-bold tabular-nums text-slate-700">{avg.toFixed(1)}%</span>
                            ) : (
                              <span className="shrink-0 text-[11px] text-slate-400">дүнгүй</span>
                            )}
                          </div>
                          <div className="mt-1.5"><MiniBar value={avg} tone={avg >= 80 ? "emerald" : avg >= 60 ? "amber" : "rose"} /></div>
                          <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-slate-400">
                            <span>{sum ? `${sum.count} үнэлгээ` : "Үнэлгээ байхгүй"}</span>
                            {sum && <span className={`rounded px-1.5 py-0.5 font-semibold ${band.tone}`}>{band.label}</span>}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}

              {grades.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center">
                  <Award className="mx-auto h-9 w-9 text-slate-300" />
                  <p className="mt-3 text-sm text-slate-500">Үнэлгээ олдсонгүй. «Дүн нэмэх» товчоор эхлээрэй.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Сурагч</th>
                        <th>Үнэлгээ</th>
                        <th>Оноо</th>
                        <th>Хувь</th>
                        <th>Огноо</th>
                        <th className="text-right">Үйлдэл</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grades.map((g) => {
                        const pct = g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0;
                        const band = gradeBand(pct);
                        return (
                          <tr key={g.id}>
                            <td>
                              <p className="font-semibold text-slate-800">{fullName(g.studentLast, g.studentFirst)}</p>
                              <p className="text-[11px] text-slate-400">{ASSESSMENT_TYPE_LABELS[g.assessmentType]}</p>
                            </td>
                            <td className="max-w-[240px]">
                              <p className="truncate text-[13px] font-medium text-slate-700">{g.assessmentTitle}</p>
                              {g.feedback && <p className="mt-0.5 line-clamp-1 text-[11.5px] text-slate-400">{g.feedback}</p>}
                            </td>
                            <td className="whitespace-nowrap text-[13px] font-bold tabular-nums text-slate-800">
                              {g.score}<span className="text-[11.5px] font-medium text-slate-400"> / {g.maxScore}</span>
                            </td>
                            <td className="whitespace-nowrap">
                              <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-bold tabular-nums ${band.tone}`}>{formatPercent(pct, 1)}</span>
                            </td>
                            <td className="whitespace-nowrap text-[12px] text-slate-500">{formatDateShort(g.assessedAt)}</td>
                            <td>
                              <div className="flex items-center justify-end gap-1">
                                <ModalForm
                                  trigger={<><Pencil className="h-3.5 w-3.5" /> Засах</>}
                                  triggerVariant="ghost"
                                  triggerSize="xs"
                                  title="Дүн засах"
                                  description={`${fullName(g.studentLast, g.studentFirst)} · ${g.assessmentTitle}`}
                                  action={updateGradeAction}
                                  submitLabel="Засвар хадгалах"
                                  size="lg"
                                >
                                  {gradeFields(g)}
                                </ModalForm>
                                <ModalForm
                                  trigger={<><Trash2 className="h-3.5 w-3.5" /> Устгах</>}
                                  triggerVariant="ghost"
                                  triggerSize="xs"
                                  triggerClassName="text-rose-600 hover:bg-rose-50"
                                  title="Дүн устгах"
                                  description={`${fullName(g.studentLast, g.studentFirst)} · «${g.assessmentTitle}» (${g.score}/${g.maxScore})`}
                                  action={deleteGradeAction}
                                  submitLabel="Устгах"
                                  submitVariant="danger"
                                  size="sm"
                                >
                                  <input type="hidden" name="id" value={g.id} />
                                  <Field label="Устгах шалтгаан" required hint="Устгал аудит бүртгэлд шалтгааны хамт үлдэнэ.">
                                    <Textarea name="reason" required minLength={2} maxLength={300} rows={3} placeholder="Жишээ: Давхар бүртгэсэн тул устгав." />
                                  </Field>
                                </ModalForm>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-[12px] text-slate-400">
            <CalendarDays className="h-3.5 w-3.5" /> Дүнгийн засвар бүр шалтгааны хамт <code className="rounded bg-slate-100 px-1">grade_history</code> болон аудит бүртгэлд хадгалагдана. Сурагчид зөвхөн өөрийн дүнг харна.
          </p>
        </>
      )}
    </>
  );
}
