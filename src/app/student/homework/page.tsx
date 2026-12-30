import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { CheckCircle2, ClipboardList, Clock, FileText, MessageSquare, Paperclip, Send, Upload } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireStudentPage } from "@/lib/auth/session";
import { getStudentClassIds, getStudentClasses } from "@/lib/student-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { ModalForm } from "@/components/portal/action-form";
import { Field, Textarea } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { submitAssignmentAction } from "@/app/actions/student";
import { SUBMISSION_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "Миний даалгавар" };

export default async function StudentHomeworkPage() {
  const { student } = await requireStudentPage();
  const db = await getDb();
  const classIds = await getStudentClassIds(student.id);
  const classes = await getStudentClasses(student.id);
  const now = new Date();

  const rows = classIds.length
    ? await db
        .select({
          id: s.assignments.id,
          title: s.assignments.title,
          instructions: s.assignments.instructions,
          category: s.assignments.category,
          dueAt: s.assignments.dueAt,
          maxScore: s.assignments.maxScore,
          allowLate: s.assignments.allowLate,
          submissionId: s.submissions.id,
          submissionStatus: s.submissions.status,
          textAnswer: s.submissions.textAnswer,
          fileId: s.submissions.fileId,
          submittedAt: s.submissions.submittedAt,
          score: s.submissions.score,
          feedback: s.submissions.feedback,
          reviewedAt: s.submissions.reviewedAt,
        })
        .from(s.assignments)
        .innerJoin(s.assignmentClasses, eq(s.assignmentClasses.assignmentId, s.assignments.id))
        .leftJoin(
          s.submissions,
          and(eq(s.submissions.assignmentId, s.assignments.id), eq(s.submissions.studentId, student.id)),
        )
        .where(and(inArray(s.assignmentClasses.classId, classIds), eq(s.assignments.status, "PUBLISHED")))
        .orderBy(asc(s.assignments.dueAt))
    : [];

  const assignmentIds = [...new Set(rows.map((r) => r.id))];
  const classLinks = assignmentIds.length
    ? await db
        .select({ assignmentId: s.assignmentClasses.assignmentId, className: s.classes.name })
        .from(s.assignmentClasses)
        .innerJoin(s.classes, eq(s.classes.id, s.assignmentClasses.classId))
        .where(inArray(s.assignmentClasses.assignmentId, assignmentIds))
    : [];
  const myClassNames = new Set(classes.map((c) => c.name));
  const classMap = new Map<string, string[]>();
  for (const l of classLinks) {
    if (!myClassNames.has(l.className)) continue;
    const arr = classMap.get(l.assignmentId) ?? [];
    if (!arr.includes(l.className)) arr.push(l.className);
    classMap.set(l.assignmentId, arr);
  }

  const assignments = [...new Map(rows.map((r) => [r.id, r])).values()];
  const isOverdue = (a: (typeof assignments)[number]) => new Date(a.dueAt).getTime() < now.getTime();
  const isReviewed = (a: (typeof assignments)[number]) => a.submissionStatus === "REVIEWED";
  const pending = assignments.filter((a) => !a.submissionId && !isOverdue(a));
  const submitted = assignments.filter((a) => a.submissionId && !isReviewed(a));
  const reviewed = assignments.filter((a) => isReviewed(a));
  const overdue = assignments.filter((a) => !a.submissionId && isOverdue(a));

  const fieldsFor = (a: (typeof assignments)[number]) => (
    <>
      <input type="hidden" name="assignmentId" value={a.id} />
      <div className="rounded-2xl border border-emerald-900/10 bg-emerald-50/50 px-3.5 py-3 text-[12.5px] leading-relaxed text-slate-600">
        <p className="font-semibold text-brand-deeper">{a.title}</p>
        <p className="mt-0.5">{a.instructions}</p>
        <p className="mt-1.5 text-[11.5px] text-slate-500">Хугацаа: {formatDateTime(a.dueAt)} · Дээд оноо: {a.maxScore}</p>
      </div>
      <Field label="Хариулт" hint="Хариултаа бичих эсвэл файл хавсаргана уу. Аль нэг нь заавал байх ёстой.">
        <Textarea name="textAnswer" maxLength={4000} rows={6} defaultValue={a.textAnswer ?? ""} placeholder="Хариултаа энд бичнэ үү..." />
      </Field>
      <Field label="Файл хавсаргах (сонголтоор)" hint="PDF, зураг, Word, Excel, ZIP (хамгийн ихдээ 10MB).">
        <input
          type="file"
          name="file"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,image/jpeg,image/png,image/webp,image/gif"
          className="block w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-[12.5px] text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-[12px] file:font-semibold file:text-emerald-700"
        />
      </Field>
      {a.fileId && <p className="text-[11.5px] text-slate-400">Өмнө нь хавсаргасан файл байна. Шинэ файл сонгохгүй бол хуучин файл хэвээр үлдэнэ.</p>}
      {isOverdue(a) && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] font-medium text-amber-800">
          Хугацаа хэтэрсэн байна. {a.allowLate ? "Хоцорсон илгээлт хүлээн авч, хоцорсон гэж тэмдэглэнэ." : "Энэ даалгаварт хоцорсон илгээлт хүлээж авахгүй."}
        </p>
      )}
    </>
  );

  // Group definitions for rendering
  const groups: {
    key: string;
    title: string;
    description: string;
    items: typeof assignments;
    tone: "emerald" | "sky" | "amber" | "rose";
  }[] = [
    { key: "pending", title: "Илгээх даалгавар", description: "Хугацаа нь болоогүй, илгээгээгүй байгаа даалгаврууд", items: pending, tone: "emerald" },
    { key: "overdue", title: "Хугацаа хэтэрсэн", description: "Хугацаа нь өнгөрсөн боловч илгээгээгүй даалгаврууд", items: overdue, tone: "rose" },
    { key: "submitted", title: "Илгээсэн, шалгалт хүлээж буй", description: "Багш шалгаж үнэлэхээс өмнө дахин засварлаж илгээх боломжтой", items: submitted, tone: "sky" },
    { key: "reviewed", title: "Үнэлэгдсэн даалгавар", description: "Багшийн оноо, тайлбар хүлээн авсан даалгаврууд", items: reviewed, tone: "amber" },
  ];

  return (
    <>
      <PageHeading
        icon={ClipboardList}
        title="Миний даалгавар"
        description="Бүлгүүдэд өгсөн даалгаврууд, илгээлтийн төлөв, багшийн үнэлгээ. Багш шалгахаас өмнө хариултаа дахин засварлаж илгээж болно."
      />

      {classIds.length === 0 ? (
        <SectionCard title="Даалгавар байхгүй">
          <p className="text-sm text-slate-500">Та одоогоор ямар нэг бүлэгт бүртгэлгүй байна.</p>
        </SectionCard>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Илгээх даалгавар" value={pending.length} icon={ClipboardList} tone="emerald" />
            <StatCard label="Хугацаа хэтэрсэн" value={overdue.length} icon={Clock} tone={overdue.length ? "rose" : "emerald"} />
            <StatCard label="Шалгалт хүлээж буй" value={submitted.length} icon={Send} tone="sky" />
            <StatCard label="Үнэлэгдсэн" value={reviewed.length} icon={CheckCircle2} tone="amber" />
          </div>

          {assignments.length === 0 ? (
            <SectionCard title="Даалгавар байхгүй" className="mt-5">
              <p className="py-6 text-center text-sm text-slate-500">Одоогоор танай бүлгүүдэд даалгавар өгөөгүй байна.</p>
            </SectionCard>
          ) : (
            <div className="mt-5 space-y-5">
              {groups.map((group) =>
                group.items.length === 0 ? null : (
                  <SectionCard key={group.key} title={`${group.title} (${group.items.length})`} description={group.description} bodyClassName="p-0 sm:p-0">
                    <ul className="divide-y divide-slate-100">
                      {group.items.map((a) => {
                        const overdueFlag = isOverdue(a);
                        const myClasses = classMap.get(a.id) ?? [];
                        const canSubmit = !isReviewed(a) && (!overdueFlag || a.allowLate);
                        return (
                          <li key={a.id} className="p-5 sm:p-6">
                            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                              <div className="min-w-0 flex-1">
                                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                                  <Badge variant="outline">{a.category}</Badge>
                                  {myClasses.map((n) => (
                                    <span key={n} className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">{n}</span>
                                  ))}
                                  {a.submissionStatus && (
                                    <Badge variant={a.submissionStatus === "REVIEWED" ? "success" : a.submissionStatus === "LATE" ? "purple" : "info"}>
                                      {SUBMISSION_STATUS_LABELS[a.submissionStatus]}
                                    </Badge>
                                  )}
                                  {!a.submissionId && overdueFlag && <Badge variant="danger">Илгээгээгүй</Badge>}
                                  {!a.submissionId && !overdueFlag && <Badge variant="warning">Илгээгээгүй</Badge>}
                                </div>
                                <h3 className="font-display text-[17px] font-bold text-brand-deeper">{a.title}</h3>
                                <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-slate-600">{a.instructions}</p>
                                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-slate-500">
                                  <span className={cn("inline-flex items-center gap-1 font-medium", overdueFlag && !a.submissionId ? "text-rose-600" : "text-slate-600")}>
                                    <Clock className="h-3.5 w-3.5" /> {formatDateTime(a.dueAt)}
                                    <span className="font-normal text-slate-400">({formatRelative(a.dueAt)})</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1"><FileText className="h-3.5 w-3.5" /> Дээд оноо: {a.maxScore}</span>
                                  {!a.allowLate && <span className="text-[11.5px] font-semibold text-rose-500">Хоцорсон илгээлт хүлээхгүй</span>}
                                </div>

                                {a.submissionId && (
                                  <div className="mt-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Миний илгээлт · {a.submittedAt ? formatDateTime(a.submittedAt) : "—"}</p>
                                    {a.textAnswer && <p className="mt-1.5 whitespace-pre-line text-[12.5px] leading-relaxed text-slate-600">{a.textAnswer}</p>}
                                    {a.fileId && (
                                      <a href={`/api/files/${a.fileId}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-700 hover:underline">
                                        <Paperclip className="h-3.5 w-3.5" /> Хавсаргасан файл харах
                                      </a>
                                    )}
                                    {a.score != null && (
                                      <p className="mt-2 text-[13px] font-bold text-brand-deeper">Оноо: {a.score} / {a.maxScore}</p>
                                    )}
                                    {a.feedback && (
                                      <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-white px-3 py-2 text-[12.5px] leading-relaxed text-slate-600">
                                        <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" /> {a.feedback}
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-stretch">
                                {canSubmit && (
                                  <ModalForm
                                    trigger={a.submissionId ? <><Upload className="h-3.5 w-3.5" /> Дахин илгээх</> : <><Send className="h-3.5 w-3.5" /> Илгээх</>}
                                    triggerVariant={a.submissionId ? "outline" : "primary"}
                                    triggerSize="sm"
                                    title={a.submissionId ? "Даалгаврыг дахин илгээх" : "Даалгавар илгээх"}
                                    description={`${a.title} · Хугацаа ${formatDateTime(a.dueAt)}`}
                                    action={submitAssignmentAction}
                                    submitLabel={a.submissionId ? "Дахин илгээх" : "Илгээх"}
                                    size="lg"
                                  >
                                    {fieldsFor(a)}
                                  </ModalForm>
                                )}
                                {isReviewed(a) && (
                                  <span className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-700">
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Үнэлэгдсэн
                                  </span>
                                )}
                                {!canSubmit && !isReviewed(a) && (
                                  <span className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-[12px] font-semibold text-slate-500">
                                    Хугацаа дууссан
                                  </span>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </SectionCard>
                ),
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
