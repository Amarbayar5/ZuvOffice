import Link from "next/link";
import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { GraduationCap, MessageSquarePlus, NotebookPen, Search, Users } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireTeacherPage } from "@/lib/auth/session";
import { getTeacherClassIds } from "@/lib/teacher-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { ModalForm } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { saveTeacherNoteAction } from "@/app/actions/teacher";
import { NOTE_VISIBILITY_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { fullName, initials } from "@/lib/utils";

export const metadata = { title: "Сурагчид" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function TeacherStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; q?: string }>;
}) {
  const { user, teacher } = await requireTeacherPage();
  const params = await searchParams;
  const db = await getDb();
  const classIds = await getTeacherClassIds(teacher.id);

  const classes = classIds.length
    ? await db
        .select({ id: s.classes.id, name: s.classes.name, courseTitle: s.courses.title })
        .from(s.classes)
        .innerJoin(s.courses, eq(s.classes.courseId, s.courses.id))
        .where(inArray(s.classes.id, classIds))
        .orderBy(asc(s.classes.name))
    : [];
  const selectedClassId = params.classId && UUID_RE.test(params.classId) && classIds.includes(params.classId) ? params.classId : "";
  const q = (params.q ?? "").trim().slice(0, 80);

  const scopeIds = selectedClassId ? [selectedClassId] : classIds;
  let members: {
    studentId: string;
    code: string;
    grade: string;
    lastName: string;
    firstName: string;
    email: string;
    phone: string | null;
    classId: string;
    className: string;
  }[] = [];
  if (scopeIds.length) {
    const conds: SQL[] = [inArray(s.classStudents.classId, scopeIds), eq(s.classStudents.status, "ACTIVE")];
    if (q) {
      const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
      const search = sql`(${s.users.lastName} ilike ${like} or ${s.users.firstName} ilike ${like} or ${s.students.studentCode} ilike ${like} or ${s.users.email} ilike ${like})`;
      conds.push(search);
    }
    members = await db
      .select({
        studentId: s.students.id,
        code: s.students.studentCode,
        grade: s.students.grade,
        lastName: s.users.lastName,
        firstName: s.users.firstName,
        email: s.users.email,
        phone: s.users.phone,
        classId: s.classes.id,
        className: s.classes.name,
      })
      .from(s.classStudents)
      .innerJoin(s.classes, eq(s.classStudents.classId, s.classes.id))
      .innerJoin(s.students, eq(s.classStudents.studentId, s.students.id))
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .where(and(...conds))
      .orderBy(asc(s.classes.name), asc(s.users.lastName), asc(s.users.firstName));
  }

  // Group by student
  const byStudent = new Map<string, { info: (typeof members)[number]; classes: { id: string; name: string }[] }>();
  for (const m of members) {
    const existing = byStudent.get(m.studentId);
    if (existing) existing.classes.push({ id: m.classId, name: m.className });
    else byStudent.set(m.studentId, { info: m, classes: [{ id: m.classId, name: m.className }] });
  }
  const students = [...byStudent.values()];
  const studentIds = students.map((st) => st.info.studentId);

  const notes = studentIds.length
    ? await db
        .select({
          id: s.teacherNotes.id,
          studentId: s.teacherNotes.studentId,
          category: s.teacherNotes.category,
          description: s.teacherNotes.description,
          visibility: s.teacherNotes.visibility,
          createdAt: s.teacherNotes.createdAt,
        })
        .from(s.teacherNotes)
        .where(and(eq(s.teacherNotes.teacherId, teacher.id), inArray(s.teacherNotes.studentId, studentIds)))
        .orderBy(desc(s.teacherNotes.createdAt))
    : [];
  const notesByStudent = new Map<string, typeof notes>();
  for (const n of notes) {
    const arr = notesByStudent.get(n.studentId) ?? [];
    arr.push(n);
    notesByStudent.set(n.studentId, arr);
  }

  return (
    <>
      <PageHeading
        icon={GraduationCap}
        title="Миний сурагчид"
        description="Бүлгүүд дэх сурагчдын мэдээлэл, сурлагын тэмдэглэл. Тэмдэглэл нь сонгосон нууцлалын түвшингээр харагдана."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Сурагчдын тоо" value={students.length} hint={selectedClassId ? "Сонгосон бүлэг" : "Бүх бүлэг"} icon={Users} tone="emerald" />
        <StatCard label="Миний тэмдэглэл" value={notes.length} icon={NotebookPen} tone="sky" />
        <StatCard label="Бүлэг" value={classes.length} icon={GraduationCap} tone="lime" />
      </div>

      <div className="mt-5">
        <SectionCard title="Сурагчдын жагсаалт" bodyClassName="p-0 sm:p-0">
          <form method="get" className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input name="q" defaultValue={q} placeholder="Нэр, код, имэйлээр хайх..." className="pl-9" />
            </div>
            <Select name="classId" defaultValue={selectedClassId} className="sm:w-64">
              <option value="">Бүх бүлэг</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.courseTitle}</option>)}
            </Select>
            <Button type="submit" size="sm" className="h-10">Хайх</Button>
            {(q || selectedClassId) && (
              <Link href="/teacher/students" className="inline-flex h-10 items-center justify-center rounded-lg px-3 text-[12.5px] font-semibold text-slate-500 hover:bg-slate-100">Цэвэрлэх</Link>
            )}
          </form>

          {students.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <GraduationCap className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-3 text-sm text-slate-500">
                {classIds.length === 0 ? "Танд бүлэг хуваарилагдаагүй байна." : "Сурагч олдсонгүй."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {students.map(({ info: st, classes: stClasses }) => {
                const stNotes = notesByStudent.get(st.studentId) ?? [];
                return (
                  <article key={st.studentId} className="p-5 sm:px-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[12px] font-bold text-emerald-700">{initials(st.firstName, st.lastName)}</span>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800">{fullName(st.lastName, st.firstName)}</p>
                          <p className="font-mono text-[11.5px] text-slate-400">{st.code} · {st.grade}</p>
                          <p className="mt-1 text-[12px] text-slate-500">{st.email}{st.phone ? ` · ${st.phone}` : ""}</p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {stClasses.map((c) => (
                              <Link key={c.id} href={`/teacher/attendance?classId=${c.id}`} className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 hover:bg-emerald-100">
                                {c.name}
                              </Link>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/teacher/grades?classId=${stClasses[0].id}&studentId=${st.studentId}`} className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-3 text-[12px] font-semibold text-slate-600 hover:bg-slate-50">Дүн харах</Link>
                        <ModalForm
                          trigger={<><MessageSquarePlus className="h-3.5 w-3.5" /> Тэмдэглэл нэмэх</>}
                          triggerVariant="primary"
                          triggerSize="sm"
                          title={`${fullName(st.lastName, st.firstName)} — тэмдэглэл`}
                          description="Сурлагын байдал, анхаарах зүйл, эцэг эхтэй ярилцсан мэдээллийг тэмдэглэнэ."
                          action={saveTeacherNoteAction}
                          submitLabel="Хадгалах"
                          size="md"
                        >
                          <input type="hidden" name="studentId" value={st.studentId} />
                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Ангилал" required>
                              <Select name="category" defaultValue="Ерөнхий">
                                <option value="Ерөнхий">Ерөнхий</option>
                                <option value="Сурлага">Сурлага</option>
                                <option value="Ирц">Ирц</option>
                                <option value="Зан төлөв">Зан төлөв</option>
                                <option value="Эцэг эхтэй ярилцсан">Эцэг эхтэй ярилцсан</option>
                                <option value="Онцгой анхаарал">Онцгой анхаарал</option>
                              </Select>
                            </Field>
                            <Field label="Харагдах байдал" required>
                              <Select name="visibility" defaultValue="PRIVATE">
                                {Object.entries(NOTE_VISIBILITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                              </Select>
                            </Field>
                            <Field label="Тэмдэглэл" required className="sm:col-span-2">
                              <Textarea name="description" required minLength={3} maxLength={2000} rows={4} placeholder="Ажиглалт, дэвшил, цаашид анхаарах зүйл..." />
                            </Field>
                          </div>
                        </ModalForm>
                      </div>
                    </div>

                    {stNotes.length > 0 && (
                      <div className="mt-4 rounded-2xl bg-slate-50/80 p-3.5">
                        <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Миний тэмдэглэлүүд ({stNotes.length})</p>
                        <ul className="space-y-2">
                          {stNotes.slice(0, 4).map((n) => (
                            <li key={n.id} className="rounded-xl border border-slate-200/70 bg-white px-3 py-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline">{n.category}</Badge>
                                <Badge variant={n.visibility === "STUDENT_VISIBLE" ? "success" : n.visibility === "ADMIN" ? "info" : "neutral"}>{NOTE_VISIBILITY_LABELS[n.visibility]}</Badge>
                                <span className="text-[10.5px] text-slate-400">{formatDateTime(n.createdAt)}</span>
                              </div>
                              <p className="mt-1.5 whitespace-pre-line text-[12.5px] leading-relaxed text-slate-600">{n.description}</p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>
      <p className="mt-4 text-[12px] text-slate-400">Тэмдэглэлийг зөвхөн та болон (сонгосон бол) захиргаа, сурагч харна. Бусад багш нар харахгүй.</p>
      <span className="sr-only">{user.email}</span>
    </>
  );
}
