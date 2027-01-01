import { desc, eq, inArray } from "drizzle-orm";
import { Archive, CheckCircle2, ClipboardList, FileText, Paperclip, Pencil, Plus } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireTeacherPage } from "@/lib/auth/session";
import { getTeacherClassIds, getTeacherClasses } from "@/lib/teacher-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { ModalForm, InlineAction } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import {
  archiveTeacherAssignmentAction,
  reviewSubmissionAction,
  saveTeacherAssignmentAction,
} from "@/app/actions/teacher";
import { SUBMISSION_STATUS_LABELS } from "@/lib/constants";
import { addDaysISO, formatDateTime, formatTime, todayISO } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Даалгавар" };

const STATUS_BADGE: Record<string, "success" | "warning" | "info" | "neutral" | "purple"> = {
  PUBLISHED: "success",
  DRAFT: "warning",
  ARCHIVED: "neutral",
  SUBMITTED: "info",
  UNDER_REVIEW: "warning",
  REVIEWED: "success",
  LATE: "purple",
};

function toLocalInput(value: Date | string): string {
  const d = new Date(value);
  return `${todayISO(d)}T${formatTime(d)}`;
}

export default async function TeacherHomeworkPage() {
  const { user, teacher } = await requireTeacherPage();
  const db = await getDb();
  const classIds = await getTeacherClassIds(teacher.id);
  const classes = await getTeacherClasses(teacher.id);
  const today = todayISO();

  const assignmentIds = classIds.length
    ? (
        await db
          .select({ assignmentId: s.assignmentClasses.assignmentId })
          .from(s.assignmentClasses)
          .where(inArray(s.assignmentClasses.classId, classIds))
      ).map((r) => r.assignmentId)
    : [];
  const uniqueAssignmentIds = [...new Set(assignmentIds)];

  const [assignments, links, submissions] = await Promise.all([
    uniqueAssignmentIds.length
      ? db
          .select({
            id: s.assignments.id,
            title: s.assignments.title,
            instructions: s.assignments.instructions,
            category: s.assignments.category,
            dueAt: s.assignments.dueAt,
            maxScore: s.assignments.maxScore,
            allowLate: s.assignments.allowLate,
            status: s.assignments.status,
            createdAt: s.assignments.createdAt,
            authorLast: s.users.lastName,
            authorFirst: s.users.firstName,
            authorId: s.assignments.createdById,
          })
          .from(s.assignments)
          .leftJoin(s.users, eq(s.assignments.createdById, s.users.id))
          .where(inArray(s.assignments.id, uniqueAssignmentIds))
          .orderBy(desc(s.assignments.dueAt))
          .limit(60)
      : Promise.resolve([]),
    uniqueAssignmentIds.length
      ? db
          .select({ assignmentId: s.assignmentClasses.assignmentId, classId: s.assignmentClasses.classId, className: s.classes.name })
          .from(s.assignmentClasses)
          .innerJoin(s.classes, eq(s.assignmentClasses.classId, s.classes.id))
          .where(inArray(s.assignmentClasses.assignmentId, uniqueAssignmentIds))
      : Promise.resolve([]),
    uniqueAssignmentIds.length
      ? db
          .select({
            id: s.submissions.id,
            assignmentId: s.submissions.assignmentId,
            status: s.submissions.status,
            textAnswer: s.submissions.textAnswer,
            fileId: s.submissions.fileId,
            submittedAt: s.submissions.submittedAt,
            score: s.submissions.score,
            feedback: s.submissions.feedback,
            maxScore: s.assignments.maxScore,
            assignmentTitle: s.assignments.title,
            studentLast: s.users.lastName,
            studentFirst: s.users.firstName,
            studentCode: s.students.studentCode,
          })
          .from(s.submissions)
          .innerJoin(s.assignments, eq(s.submissions.assignmentId, s.assignments.id))
          .innerJoin(s.students, eq(s.submissions.studentId, s.students.id))
          .innerJoin(s.users, eq(s.students.userId, s.users.id))
          .where(inArray(s.submissions.assignmentId, uniqueAssignmentIds))
          .orderBy(desc(s.submissions.submittedAt))
          .limit(60)
      : Promise.resolve([]),
  ]);

  const classMap = new Map<string, { id: string; name: string }[]>();
  for (const l of links) {
    const arr = classMap.get(l.assignmentId) ?? [];
    arr.push({ id: l.classId, name: l.className });
    classMap.set(l.assignmentId, arr);
  }
  const subCountMap = new Map<string, number>();
  for (const sub of submissions) subCountMap.set(sub.assignmentId, (subCountMap.get(sub.assignmentId) ?? 0) + 1);
  const defaultDue = `${addDaysISO(today, 1)}T18:00`;

  const fields = (a?: (typeof assignments)[number]) => {
    const selectedClasses = new Set(a ? (classMap.get(a.id) ?? []).map((c) => c.id) : classIds.filter((id) => classes.find((c) => c.id === id)?.status === "ACTIVE"));
    return (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Даалгаврын нэр" required className="sm:col-span-2">
            <Input name="title" required maxLength={150} defaultValue={a?.title} placeholder="Жишээ: Reading Task 2 — True/False/Not Given" />
          </Field>
          <Field label="Төрөл / ангилал">
            <Input name="category" maxLength={60} defaultValue={a?.category ?? "Даалгавар"} list="teacher-assignment-categories" />
          </Field>
          <Field label="Хугацаа" required hint="Улаанбаатарын цагаар (UTC+8).">
            <Input name="dueAt" type="datetime-local" required defaultValue={a ? toLocalInput(a.dueAt) : defaultDue} />
          </Field>
          <Field label="Дээд оноо" required>
            <Input name="maxScore" type="number" min={1} max={1000} step="1" required defaultValue={a?.maxScore ?? 100} />
          </Field>
          <Field label="Төлөв" required>
            <Select name="status" defaultValue={a?.status ?? "PUBLISHED"}>
              <option value="PUBLISHED">Нийтлэх (сурагчид харагдана)</option>
              <option value="DRAFT">Ноорог</option>
              <option value="ARCHIVED">Архивлах</option>
            </Select>
          </Field>
          <Field label="Заавар / даалгаврын агуулга" required className="sm:col-span-2">
            <Textarea name="instructions" required maxLength={5000} rows={5} defaultValue={a?.instructions} placeholder="Даалгаврын дэлгэрэнгүй заавар, шалгуурыг бичнэ үү." />
          </Field>
        </div>
        <datalist id="teacher-assignment-categories">
          <option value="Даалгавар" />
          <option value="Гэрийн даалгавар" />
          <option value="Шалгалт" />
          <option value="Төсөл" />
          <option value="Унших материал" />
        </datalist>
        <div>
          <p className="field-label">Хүлээн авах бүлгүүд <span className="text-rose-500">*</span></p>
          {classes.length === 0 ? (
            <p className="text-[12.5px] text-amber-600">Танд бүлэг хуваарилагдаагүй байна.</p>
          ) : (
            <div className="grid max-h-44 gap-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-2">
              {classes.map((c) => (
                <label key={c.id} className="flex items-start gap-2 text-[12.5px] text-slate-700">
                  <Checkbox name="classIds" value={c.id} defaultChecked={selectedClasses.has(c.id)} className="mt-0.5" />
                  <span><span className="font-semibold">{c.name}</span><span className="block text-[11px] text-slate-400">{c.courseTitle}</span></span>
                </label>
              ))}
            </div>
          )}
          <p className="mt-1.5 text-[11.5px] text-slate-400">Зөвхөн өөрийн хариуцсан бүлгүүдэд даалгавар өгөх боломжтой.</p>
        </div>
        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-[13px] font-medium text-slate-700">
          <Checkbox name="allowLate" defaultChecked={a?.allowLate ?? true} />
          Хугацаа хэтэрсэн ч илгээлт хүлээн авах (хоцорсон гэж тэмдэглэнэ)
        </label>
      </>
    );
  };

  const published = assignments.filter((a) => a.status === "PUBLISHED").length;
  const pendingReview = submissions.filter((x) => x.status !== "REVIEWED").length;

  return (
    <>
      <PageHeading
        icon={ClipboardList}
        title="Даалгавар ба илгээлт"
        description="Өөрийн бүлгүүдэд даалгавар нийтлэх, сурагчдын илгээлтийг шалгаж үнэлэх. Илгээлт ирэхэд танд мэдэгдэл очно."
        actions={
          classes.length > 0 ? (
            <ModalForm
              trigger={<><Plus className="h-3.5 w-3.5" /> Шинэ даалгавар</>}
              title="Шинэ даалгавар үүсгэх"
              action={saveTeacherAssignmentAction}
              submitLabel="Хадгалах"
              triggerVariant="primary"
              size="lg"
            >
              {fields()}
            </ModalForm>
          ) : undefined
        }
      />

      {classIds.length === 0 ? (
        <SectionCard title="Танд бүлэг хуваарилагдаагүй байна">
          <p className="text-sm text-slate-500">Бүлэг хуваарилсны дараа даалгавар өгөх боломжтой болно. Захиргаатай холбогдоно уу.</p>
        </SectionCard>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Нийтлэгдсэн даалгавар" value={published} icon={ClipboardList} tone="emerald" />
            <StatCard label="Илгээлт" value={submissions.length} hint={`Шалгасан: ${submissions.length - pendingReview}`} icon={FileText} tone="sky" />
            <StatCard label="Хүлээгдэж буй шалгалт" value={pendingReview} icon={CheckCircle2} tone={pendingReview > 0 ? "amber" : "emerald"} />
          </div>

          <div className="mt-5">
            <SectionCard title={`Даалгаврууд (${assignments.length})`} description="Өөрийн бүлгүүдэд өгсөн даалгаврууд" bodyClassName="p-0 sm:p-0">
              {assignments.length === 0 ? (
                <p className="px-6 py-14 text-center text-sm text-slate-500">Даалгавар үүсгээгүй байна. «Шинэ даалгавар» товчоор эхлээрэй.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Даалгавар</th>
                        <th>Бүлэг</th>
                        <th>Хугацаа</th>
                        <th>Оноо</th>
                        <th>Илгээлт</th>
                        <th>Төлөв</th>
                        <th className="text-right">Үйлдэл</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assignments.map((a) => {
                        const cls = (classMap.get(a.id) ?? []).filter((c) => classIds.includes(c.id));
                        const own = a.authorId === user.userId;
                        return (
                          <tr key={a.id}>
                            <td className="max-w-[260px]">
                              <p className="font-semibold text-slate-800">{a.title}</p>
                              <p className="text-[11.5px] text-slate-400">{a.category} · {own ? "Миний даалгавар" : "Захиргааны даалгавар"}</p>
                            </td>
                            <td>
                              <div className="flex max-w-[200px] flex-wrap gap-1">
                                {cls.map((c) => (
                                  <span key={c.id} className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">{c.name}</span>
                                ))}
                              </div>
                            </td>
                            <td className="whitespace-nowrap text-[12px] text-slate-600">{formatDateTime(a.dueAt)}</td>
                            <td className="text-[12.5px] tabular-nums text-slate-600">
                              {a.maxScore}
                              {a.allowLate ? <span className="block text-[10.5px] text-slate-400">Хоцорсон зөвшөөрнө</span> : <span className="block text-[10.5px] text-rose-500">Хатуу хугацаа</span>}
                            </td>
                            <td className="text-[12.5px] font-semibold text-slate-700">{subCountMap.get(a.id) ?? 0}</td>
                            <td><Badge variant={STATUS_BADGE[a.status] ?? "neutral"}>{a.status === "PUBLISHED" ? "Нийтлэгдсэн" : a.status === "DRAFT" ? "Ноорог" : "Архив"}</Badge></td>
                            <td>
                              <div className="flex items-center justify-end gap-1">
                                <ModalForm
                                  trigger={<><Pencil className="h-3.5 w-3.5" /> Засах</>}
                                  triggerVariant="ghost"
                                  triggerSize="xs"
                                  title={`${a.title} — засах`}
                                  action={saveTeacherAssignmentAction}
                                  submitLabel="Хадгалах"
                                  size="lg"
                                >
                                  <input type="hidden" name="id" value={a.id} />
                                  {fields(a)}
                                </ModalForm>
                                {a.status !== "ARCHIVED" && (
                                  <InlineAction action={archiveTeacherAssignmentAction} fields={{ id: a.id }} variant="ghost" size="xs" className="text-rose-600 hover:bg-rose-50" confirm={`«${a.title}»-г архивлах уу? Сурагчдад харагдахаа болино.`} label="Даалгавар архивлах">
                                    <Archive className="h-3.5 w-3.5" />
                                  </InlineAction>
                                )}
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

          <div className="mt-5">
            <SectionCard title={`Илгээлтүүд (${submissions.length})`} description="Сурагчдын илгээсэн хариулт, хавсралтыг шалгаж үнэлнэ. Үнэлгээ өгөхөд сурагчид мэдэгдэл очно." bodyClassName="p-0 sm:p-0">
              {submissions.length === 0 ? (
                <p className="px-6 py-12 text-center text-sm text-slate-500">Одоогоор илгээлт ирээгүй байна.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Сурагч</th>
                        <th>Даалгавар</th>
                        <th>Илгээсэн</th>
                        <th>Хариулт</th>
                        <th>Төлөв</th>
                        <th className="text-right">Үйлдэл</th>
                      </tr>
                    </thead>
                    <tbody>
                      {submissions.map((sub) => (
                        <tr key={sub.id}>
                          <td>
                            <p className="font-semibold text-slate-800">{fullName(sub.studentLast, sub.studentFirst)}</p>
                            <p className="font-mono text-[11px] text-slate-400">{sub.studentCode}</p>
                          </td>
                          <td className="max-w-[180px] text-[12.5px] text-slate-700">{sub.assignmentTitle}</td>
                          <td className="whitespace-nowrap text-[12px] text-slate-500">{formatDateTime(sub.submittedAt)}</td>
                          <td>
                            <p className="line-clamp-2 max-w-[220px] text-[12px] text-slate-600">{sub.textAnswer || "Зөвхөн файл"}</p>
                            {sub.fileId && (
                              <a href={`/api/files/${sub.fileId}`} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-semibold text-emerald-700 hover:underline">
                                <Paperclip className="h-3 w-3" /> Хавсралт харах
                              </a>
                            )}
                          </td>
                          <td>
                            <Badge variant={STATUS_BADGE[sub.status] ?? "neutral"}>{SUBMISSION_STATUS_LABELS[sub.status]}</Badge>
                            {sub.score != null && <p className="mt-1 text-[11.5px] font-semibold text-slate-600">{sub.score}/{sub.maxScore}</p>}
                          </td>
                          <td className="text-right">
                            <ModalForm
                              trigger={<><CheckCircle2 className="h-3.5 w-3.5" /> Үнэлэх</>}
                              triggerVariant="ghost"
                              triggerSize="xs"
                              title="Илгээлтийг үнэлэх"
                              description={`${fullName(sub.studentLast, sub.studentFirst)} · «${sub.assignmentTitle}»`}
                              action={reviewSubmissionAction}
                              submitLabel="Хадгалах"
                              size="md"
                            >
                              <input type="hidden" name="submissionId" value={sub.id} />
                              <Field label="Оноо" hint={`Дээд оноо: ${sub.maxScore}. Хоосон орхивол оноогүй хадгална.`}>
                                <Input name="score" type="number" min={0} max={Math.min(100, sub.maxScore)} step="0.5" defaultValue={sub.score ?? ""} />
                              </Field>
                              <Field label="Төлөв" required>
                                <Select name="status" defaultValue="REVIEWED">
                                  <option value="UNDER_REVIEW">Шалгаж байна</option>
                                  <option value="REVIEWED">Шалгасан</option>
                                </Select>
                              </Field>
                              <Field label="Сурагчид харагдах үнэлгээ / зөвлөмж">
                                <Textarea name="feedback" maxLength={1500} rows={4} defaultValue={sub.feedback ?? ""} placeholder="Сайн хийлээ! Дараагийн удаа..." />
                              </Field>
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

          <p className="mt-4 flex items-center gap-1.5 text-[12px] text-slate-400">
            <FileText className="h-3.5 w-3.5" /> Хавсралт файлууд нь зөвхөн нэвтэрсэн хэрэглэгчид нээгдэх хамгаалагдсан сангаас үйлчилнэ.
          </p>
        </>
      )}
    </>
  );
}
