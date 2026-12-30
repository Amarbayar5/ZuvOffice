import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { Award, Filter, MessageSquare, Star, TrendingUp } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireStudentPage } from "@/lib/auth/session";
import { getStudentClassIds, getStudentClasses } from "@/lib/student-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard, MiniBar } from "@/components/portal/ui";
import { SimpleBarChart } from "@/components/portal/charts";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { ASSESSMENT_TYPE_LABELS } from "@/lib/constants";
import { formatDateShort, formatPercent, gradeBand } from "@/lib/format";

export const metadata = { title: "Миний дүн" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function StudentGradesPage({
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

  const conds = [eq(s.grades.studentId, student.id)];
  if (selectedClassId) conds.push(eq(s.grades.classId, selectedClassId));

  const [grades, allGrades] = await Promise.all([
    db
      .select({
        id: s.grades.id,
        classId: s.grades.classId,
        className: s.classes.name,
        assessmentTitle: s.grades.assessmentTitle,
        assessmentType: s.grades.assessmentType,
        score: s.grades.score,
        maxScore: s.grades.maxScore,
        weight: s.grades.weight,
        feedback: s.grades.feedback,
        assessedAt: s.grades.assessedAt,
      })
      .from(s.grades)
      .innerJoin(s.classes, eq(s.grades.classId, s.classes.id))
      .where(and(...conds))
      .orderBy(desc(s.grades.assessedAt), desc(s.grades.createdAt))
      .limit(200),
    db
      .select({ classId: s.grades.classId, score: s.grades.score, maxScore: s.grades.maxScore })
      .from(s.grades)
      .where(eq(s.grades.studentId, student.id)),
  ]);

  const pctOf = (score: number, max: number) => (max > 0 ? (score / max) * 100 : 0);
  const overallAvg = allGrades.length ? allGrades.reduce((sum, g) => sum + pctOf(g.score, g.maxScore), 0) / allGrades.length : 0;
  const band = gradeBand(overallAvg);
  const best = allGrades.length ? Math.max(...allGrades.map((g) => pctOf(g.score, g.maxScore))) : 0;

  const perClass = classes.map((c) => {
    const rows = allGrades.filter((g) => g.classId === c.id);
    const avg = rows.length ? rows.reduce((sum, g) => sum + pctOf(g.score, g.maxScore), 0) / rows.length : 0;
    return { id: c.id, name: c.name, count: rows.length, avg };
  });
  const activePerClass = perClass.filter((c) => c.count > 0);

  const chartData = [...grades]
    .slice(0, 10)
    .reverse()
    .map((g) => ({
      name: g.assessmentTitle.length > 14 ? `${g.assessmentTitle.slice(0, 13)}…` : g.assessmentTitle,
      "Хувь (%)": Math.round(pctOf(g.score, g.maxScore)),
    }));

  return (
    <>
      <PageHeading
        icon={Award}
        title="Миний дүн"
        description="Үнэлгээ, оноо, багшийн тайлбарыг хичээлээр шүүж харна. Дүнгийн засвар хийгдсэн тохиолдолд шинэчлэгдсэн оноо харагдана."
      />

      {classIds.length === 0 ? (
        <SectionCard title="Үнэлгээ байхгүй">
          <p className="text-sm text-slate-500">Та одоогоор ямар нэг бүлэгт бүртгэлгүй байна.</p>
        </SectionCard>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Дундаж амжилт" value={formatPercent(overallAvg, 1)} hint={allGrades.length ? `${band.label} · ${band.grade} оноо` : "Үнэлгээ байхгүй"} icon={TrendingUp} tone={overallAvg >= 80 ? "emerald" : overallAvg >= 60 ? "amber" : "rose"} />
            <StatCard label="Нийт үнэлгээ" value={allGrades.length} icon={Award} tone="sky" />
            <StatCard label="Хамгийн өндөр" value={allGrades.length ? formatPercent(best, 1) : "—"} icon={Star} tone="lime" />
            <StatCard label="Үнэлгээтэй хичээл" value={activePerClass.length} hint={`Нийт ${classes.length} хичээл`} icon={Award} tone="amber" />
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <SectionCard title="Үнэлгээнүүд" description={selectedClassId ? "Сонгосон хичээлээр шүүсэн" : "Бүх хичээлээр"} className="xl:col-span-2" bodyClassName="p-0 sm:p-0">
              <form method="get" className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-end sm:px-6">
                <div className="flex-1">
                  <label htmlFor="grade-class-filter" className="field-label">Хичээл</label>
                  <Select id="grade-class-filter" name="classId" defaultValue={selectedClassId}>
                    <option value="">Бүх хичээл</option>
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </div>
                <Button type="submit" size="sm" className="h-10"><Filter className="h-3.5 w-3.5" /> Шүүх</Button>
                {selectedClassId && (
                  <Link href="/student/grades" className="inline-flex h-10 items-center justify-center rounded-lg px-3 text-[12.5px] font-semibold text-slate-500 hover:bg-slate-100">Цэвэрлэх</Link>
                )}
              </form>

              {grades.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <Award className="mx-auto h-9 w-9 text-slate-300" />
                  <p className="mt-3 text-sm text-slate-500">Үнэлгээ олдсонгүй.</p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {grades.map((g) => {
                    const pct = pctOf(g.score, g.maxScore);
                    const b = gradeBand(pct);
                    return (
                      <li key={g.id} className="px-5 py-4 sm:px-6">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">{g.className}</span>
                              <span className="text-[10.5px] font-medium text-slate-400">{ASSESSMENT_TYPE_LABELS[g.assessmentType]}</span>
                              <span className="text-[10.5px] text-slate-400">· {formatDateShort(g.assessedAt)}</span>
                            </div>
                            <p className="mt-1 text-[14px] font-semibold text-slate-800">{g.assessmentTitle}</p>
                            {g.feedback && (
                              <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-[12.5px] leading-relaxed text-slate-600">
                                <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" /> {g.feedback}
                              </p>
                            )}
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="font-display text-[20px] font-extrabold leading-none text-brand-deeper">
                              {g.score}<span className="text-[12px] font-medium text-slate-400"> / {g.maxScore}</span>
                            </p>
                            <span className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${b.tone}`}>{formatPercent(pct, 0)} · {b.label}</span>
                          </div>
                        </div>
                        <div className="mt-2.5"><MiniBar value={pct} tone={pct >= 80 ? "emerald" : pct >= 60 ? "amber" : "rose"} /></div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </SectionCard>

            <div className="space-y-5">
              <SectionCard title="Сүүлийн 10 үнэлгээний харьцуулалт" description="Хувиар (%)">
                {chartData.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">Мэдээлэл байхгүй.</p>
                ) : (
                  <SimpleBarChart data={chartData} xKey="name" series={[{ key: "Хувь (%)", name: "Хувь (%)", color: "#059669" }]} height={260} />
                )}
              </SectionCard>

              <SectionCard title="Хичээлүүдийн дундаж" description="Өөрийн үнэлгээгээр">
                {activePerClass.length === 0 ? (
                  <p className="text-sm text-slate-500">Үнэлгээ байхгүй.</p>
                ) : (
                  <ul className="space-y-3.5">
                    {activePerClass.map((c) => (
                      <li key={c.id}>
                        <div className="mb-1.5 flex items-center justify-between gap-2 text-[12.5px]">
                          <Link href={`/student/grades?classId=${c.id}`} className="truncate font-semibold text-slate-700 hover:text-emerald-700">{c.name}</Link>
                          <span className="shrink-0 font-bold tabular-nums text-slate-700">{formatPercent(c.avg, 1)}</span>
                        </div>
                        <MiniBar value={c.avg} tone={c.avg >= 80 ? "emerald" : c.avg >= 60 ? "amber" : "rose"} />
                        <p className="mt-1 text-[10.5px] text-slate-400">{c.count} үнэлгээ</p>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCard>
            </div>
          </div>
        </>
      )}
    </>
  );
}
