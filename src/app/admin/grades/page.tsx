import Link from "next/link";
import { and, count, desc, eq, isNull, ne, sql, type SQL } from "drizzle-orm";
import { Award, Download, Pencil, TrendingUp } from "lucide-react";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard, MiniBar } from "@/components/portal/ui";
import { ModalForm } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { adminUpdateGradeAction } from "@/app/actions/admin-academics";
import { ASSESSMENT_TYPE_LABELS } from "@/lib/constants";
import { formatDateShort, formatPercent, gradeBand } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Дүн" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminGradesPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; page?: string }>;
}) {
  await requireRolePage("ADMIN");
  const params = await searchParams;
  const db = await getDb();
  const classId = params.classId && UUID_RE.test(params.classId) ? params.classId : "";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const PAGE_SIZE = 25;

  const classCond: SQL[] = [];
  if (classId) classCond.push(eq(s.grades.classId, classId));
  const gradedByUser = alias(s.users, "graded_by");

  const [classes, rows, totalRow, aggRow] = await Promise.all([
    db
      .select({ id: s.classes.id, name: s.classes.name, courseTitle: s.courses.title })
      .from(s.classes)
      .innerJoin(s.courses, eq(s.classes.courseId, s.courses.id))
      .where(and(isNull(s.classes.deletedAt), ne(s.classes.status, "ARCHIVED")))
      .orderBy(sql`${s.classes.name} asc`),
    db
      .select({
        id: s.grades.id,
        studentId: s.grades.studentId,
        classId: s.grades.classId,
        title: s.grades.assessmentTitle,
        type: s.grades.assessmentType,
        score: s.grades.score,
        maxScore: s.grades.maxScore,
        weight: s.grades.weight,
        feedback: s.grades.feedback,
        assessedAt: s.grades.assessedAt,
        updatedAt: s.grades.updatedAt,
        studentLast: s.users.lastName,
        studentFirst: s.users.firstName,
        studentCode: s.students.studentCode,
        className: s.classes.name,
        gradedByLast: gradedByUser.lastName,
        gradedByFirst: gradedByUser.firstName,
      })
      .from(s.grades)
      .innerJoin(s.students, eq(s.grades.studentId, s.students.id))
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .innerJoin(s.classes, eq(s.grades.classId, s.classes.id))
      .leftJoin(gradedByUser, eq(s.grades.gradedById, gradedByUser.id))
      .where(classCond.length ? and(...classCond) : undefined)
      .orderBy(desc(s.grades.assessedAt), desc(s.grades.updatedAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ v: count() }).from(s.grades).where(classCond.length ? and(...classCond) : undefined),
    db
      .select({
        cnt: count(),
        avgPct: sql<string>`coalesce(avg(${s.grades.score} / nullif(${s.grades.maxScore}, 0) * 100), 0)`,
        best: sql<string>`coalesce(max(${s.grades.score} / nullif(${s.grades.maxScore}, 0) * 100), 0)`,
      })
      .from(s.grades),
  ]);

  const total = Number(totalRow[0]?.v ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const avg = Number(aggRow[0]?.avgPct ?? 0);
  const best = Number(aggRow[0]?.best ?? 0);
  const exportHref = `/api/export?type=grades${classId ? `&classId=${classId}` : ""}`;

  return (
    <>
      <PageHeading
        icon={Award}
        title="Дүнгийн удирдлага"
        description="Бүх бүлгийн үнэлгээг хянаж, шаардлагатай үед шалтгаантайгаар засварлана. Засвар бүр түүхэнд хадгалагдана."
        actions={
          <a href={exportHref} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-900/15 bg-white px-3.5 text-[13px] font-semibold text-brand-deeper hover:bg-emerald-50/60">
            <Download className="h-3.5 w-3.5" /> CSV татах
          </a>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Нийт үнэлгээ" value={Number(aggRow[0]?.cnt ?? 0)} icon={Award} tone="emerald" />
        <StatCard label="Дундаж амжилт" value={formatPercent(avg, 1)} hint={gradeBand(avg).label} icon={TrendingUp} tone="sky" />
        <StatCard label="Хамгийн өндөр" value={formatPercent(best, 1)} icon={TrendingUp} tone="lime" />
      </div>

      <div className="mt-5">
        <SectionCard title={`Үнэлгээнүүд (${total})`} description="Сүүлд үнэлсэн огноогоор эрэмбэлсэн." bodyClassName="p-0 sm:p-0">
          <form method="get" className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <Select name="classId" defaultValue={classId} className="sm:max-w-md">
              <option value="">Бүх бүлэг</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.courseTitle}</option>)}
            </Select>
            <button type="submit" className="inline-flex h-10 items-center justify-center rounded-lg bg-brand-dark px-4 text-[13px] font-semibold text-white hover:bg-brand-deeper">Шүүх</button>
            {classId && (
              <Link href="/admin/grades" className="inline-flex h-10 items-center justify-center rounded-lg px-3 text-[12.5px] font-semibold text-slate-500 hover:bg-slate-100">Цэвэрлэх</Link>
            )}
          </form>

          {rows.length === 0 ? (
            <p className="px-6 py-14 text-center text-sm text-slate-500">Үнэлгээ олдсонгүй.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Сурагч</th>
                    <th>Бүлэг</th>
                    <th>Үнэлгээ</th>
                    <th>Оноо</th>
                    <th>Үнэлсэн</th>
                    <th className="text-right">Үйлдэл</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((g) => {
                    const pct = g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0;
                    const band = gradeBand(pct);
                    return (
                      <tr key={g.id}>
                        <td>
                          <p className="font-semibold text-slate-800">{fullName(g.studentLast, g.studentFirst)}</p>
                          <p className="font-mono text-[11px] text-slate-400">{g.studentCode}</p>
                        </td>
                        <td className="text-[12.5px] text-slate-600">{g.className}</td>
                        <td>
                          <p className="text-[13px] font-semibold text-slate-800">{g.title}</p>
                          <p className="text-[11.5px] text-slate-400">{ASSESSMENT_TYPE_LABELS[g.type] ?? g.type} · {formatDateShort(g.assessedAt)}</p>
                        </td>
                        <td className="min-w-[140px]">
                          <div className="flex items-center justify-between gap-2 text-[12.5px]">
                            <span className="font-bold tabular-nums text-slate-800">{g.score} / {g.maxScore}</span>
                            <span className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-bold ${band.tone}`}>{Math.round(pct)}%</span>
                          </div>
                          <div className="mt-1.5"><MiniBar value={pct} tone={pct >= 80 ? "emerald" : pct >= 60 ? "amber" : "rose"} /></div>
                        </td>
                        <td className="whitespace-nowrap text-[12px] text-slate-500">{formatDateShort(g.updatedAt)}</td>
                        <td className="text-right">
                          <ModalForm
                            trigger={<><Pencil className="h-3.5 w-3.5" /> Засах</>}
                            triggerVariant="ghost"
                            triggerSize="xs"
                            title="Дүн засах"
                            description={`${fullName(g.studentLast, g.studentFirst)} · ${g.className}. Засвар түүх болон аудит бүртгэлд үлдэнэ.`}
                            action={adminUpdateGradeAction}
                            submitLabel="Хадгалах"
                            size="lg"
                          >
                            <input type="hidden" name="id" value={g.id} />
                            <input type="hidden" name="studentId" value={g.studentId} />
                            <input type="hidden" name="classId" value={g.classId} />
                            <div className="grid gap-4 sm:grid-cols-2">
                              <Field label="Үнэлгээний нэр" required className="sm:col-span-2">
                                <Input name="assessmentTitle" required maxLength={120} defaultValue={g.title} />
                              </Field>
                              <Field label="Төрөл" required>
                                <Select name="assessmentType" defaultValue={g.type}>
                                  {Object.entries(ASSESSMENT_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                </Select>
                              </Field>
                              <Field label="Үнэлсэн огноо" required>
                                <Input name="assessedAt" type="date" required defaultValue={g.assessedAt} />
                              </Field>
                              <Field label="Оноо" required>
                                <Input name="score" type="number" step="0.5" min={0} max={g.maxScore} required defaultValue={g.score} />
                              </Field>
                              <Field label="Дээд оноо" required>
                                <Input name="maxScore" type="number" step="0.5" min={1} max={1000} required defaultValue={g.maxScore} />
                              </Field>
                              <Field label="Жин (%)">
                                <Input name="weight" type="number" step="1" min={1} max={100} defaultValue={g.weight} />
                              </Field>
                              <Field label="Тайлбар / санал" className="sm:col-span-2">
                                <Textarea name="feedback" maxLength={1000} rows={2} defaultValue={g.feedback ?? ""} />
                              </Field>
                              <Field label="Засварын шалтгаан" required hint="Аудит бүртгэлд хадгалагдана." className="sm:col-span-2">
                                <Textarea name="reason" required minLength={2} maxLength={300} rows={2} placeholder="Жишээ: Тооцооллын алдаа зассан." />
                              </Field>
                            </div>
                          </ModalForm>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-2 px-5 py-3 text-[12.5px] sm:px-6">
              <span className="text-slate-500">Хуудас {page} / {totalPages}</span>
              <div className="flex gap-1.5">
                {page > 1 && <Link href={`/admin/grades?${new URLSearchParams({ ...(classId ? { classId } : {}), page: String(page - 1) })}`} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50">Өмнөх</Link>}
                {page < totalPages && <Link href={`/admin/grades?${new URLSearchParams({ ...(classId ? { classId } : {}), page: String(page + 1) })}`} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50">Дараах</Link>}
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      <p className="mt-4 text-[12px] text-slate-400">Шинэ дүнг тухайн бүлгийн багш порталаас бүртгэнэ. Захиргаанаас хийсэн засвар бүр <code className="rounded bg-slate-100 px-1">grade_history</code> болон аудит бүртгэлд үлдэж, сурагчид мэдэгдэл очно.</p>
    </>
  );
}
