import Link from "next/link";
import { and, count, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { Download, FileUp, GraduationCap, Pencil, Plus, RotateCcw, Search, Trash2, UserPlus, Users } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard, Pagination } from "@/components/portal/ui";
import { ModalForm, InlineAction } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  archiveStudentAction,
  adminResetPasswordAction,
  createStudentAction,
  importStudentsCsvAction,
  restoreStudentAction,
  updateStudentAction,
} from "@/app/actions/admin-people";
import { ENROLLMENT_LABELS } from "@/lib/constants";
import { formatDateShort, formatDate } from "@/lib/format";
import { fullName, initials } from "@/lib/utils";

export const metadata = { title: "Сурагчид" };

type SP = Promise<{ q?: string; status?: string; page?: string }>;

const PAGE_SIZE = 12;

export default async function AdminStudentsPage({ searchParams }: { searchParams: SP }) {
  await requireRolePage("ADMIN");
  const params = await searchParams;
  const db = await getDb();
  const q = (params.q ?? "").trim().slice(0, 80);
  const status = (params.status ?? "").trim().toUpperCase();
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const archived = status === "ARCHIVED";

  const conds: SQL[] = [archived ? sql`${s.students.deletedAt} is not null` : isNull(s.students.deletedAt)];
  if (["ACTIVE", "PAUSED", "GRADUATED"].includes(status)) {
    conds.push(eq(s.students.enrollmentStatus, status as "ACTIVE" | "PAUSED" | "GRADUATED"));
  }
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
    const search = or(
      ilike(s.users.firstName, like),
      ilike(s.users.lastName, like),
      ilike(s.users.email, like),
      ilike(s.students.studentCode, like),
    );
    if (search) conds.push(search);
  }
  const where = and(...conds);

  const [rows, totalRow, statRows, statusRows] = await Promise.all([
    db
      .select({
        id: s.students.id,
        userId: s.students.userId,
        code: s.students.studentCode,
        dob: s.students.dateOfBirth,
        grade: s.students.grade,
        enrollmentStatus: s.students.enrollmentStatus,
        enrolledAt: s.students.enrolledAt,
        deletedAt: s.students.deletedAt,
        firstName: s.users.firstName,
        lastName: s.users.lastName,
        email: s.users.email,
        phone: s.users.phone,
        userStatus: s.users.status,
        guardianName: s.guardians.fullName,
        guardianRel: s.guardians.relationship,
        guardianPhone: s.guardians.phone,
      })
      .from(s.students)
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .leftJoin(s.guardians, eq(s.guardians.studentId, s.students.id))
      .where(where)
      .orderBy(sql`${s.students.createdAt} desc`)
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db
      .select({ v: count() })
      .from(s.students)
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .where(where),
    db
      .select({ status: s.students.enrollmentStatus, v: count() })
      .from(s.students)
      .where(isNull(s.students.deletedAt))
      .groupBy(s.students.enrollmentStatus),
    db
      .select({ status: s.students.enrollmentStatus, v: count() })
      .from(s.students)
      .where(and(isNull(s.students.deletedAt), isNull(s.students.deletedAt)))
      .groupBy(s.students.enrollmentStatus),
  ]);
  void statRows;
  void statusRows;

  const total = Number(totalRow[0]?.v ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const ids = rows.map((r) => r.id);
  const memberships = ids.length
    ? await db
        .select({ studentId: s.classStudents.studentId, name: s.classes.name, classId: s.classes.id })
        .from(s.classStudents)
        .innerJoin(s.classes, eq(s.classStudents.classId, s.classes.id))
        .where(and(inArray(s.classStudents.studentId, ids), eq(s.classStudents.status, "ACTIVE"), isNull(s.classes.deletedAt)))
    : [];
  const classMap = new Map<string, { id: string; name: string }[]>();
  for (const m of memberships) {
    const arr = classMap.get(m.studentId) ?? [];
    arr.push({ id: m.classId, name: m.name });
    classMap.set(m.studentId, arr);
  }

  const statusCounts = {
    ACTIVE: Number(statusRows.find((r) => r.status === "ACTIVE")?.v ?? 0),
    PAUSED: Number(statusRows.find((r) => r.status === "PAUSED")?.v ?? 0),
    GRADUATED: Number(statusRows.find((r) => r.status === "GRADUATED")?.v ?? 0),
  };
  const archivedCount = Number(
    (await db.select({ v: count() }).from(s.students).where(sql`${s.students.deletedAt} is not null`))[0]?.v ?? 0,
  );

  const exportHref = "/api/export?type=students";

  return (
    <>
      <PageHeading
        icon={GraduationCap}
        title="Сурагчид"
        description="Сурагчийн бүртгэл, асран хамгаалагчийн мэдээлэл, бүлгийн гишүүнчлэл, нэвтрэх эрхийг удирдана."
        actions={
          <>
            <a href={exportHref} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-900/15 bg-white px-3.5 text-[13px] font-semibold text-brand-deeper transition hover:bg-emerald-50/60">
              <Download className="h-3.5 w-3.5" /> CSV татах
            </a>
            <ModalForm
              trigger={<><FileUp className="h-3.5 w-3.5" /> CSV импорт</>}
              title="Сурагчдыг CSV файлаар импортлох"
              description="Гарчгийн мөр заавал байна. Нэг удаад 300 хүртэл мөр. Нууц үг хоосон бол санамсаргүй үүснэ."
              action={importStudentsCsvAction}
              submitLabel="Импортлох"
              size="lg"
            >
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-[12.5px] leading-relaxed text-slate-600">
                <p className="font-semibold text-slate-800">CSV баганын дараалал:</p>
                <code className="mt-1 block break-all text-[11.5px] text-emerald-800">
                  lastName, firstName, email, phone, dateOfBirth, grade, guardianName, guardianRelationship, guardianPhone, password
                </code>
                <p className="mt-1.5">Жишээ: <code>Бат, Сараа, saraa@example.com, 99112233, 2012-05-14, 6-р анги, Батболд, Эцэг, 99114455, Saraa#2026</code>. Огноо YYYY-MM-DD. UTF-8 кодчилол.</p>
              </div>
              <Field label="CSV файл" required>
                <Input type="file" name="file" accept=".csv,text/csv" required className="file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-[12px] file:font-semibold file:text-emerald-700" />
              </Field>
            </ModalForm>
            <ModalForm
              trigger={<><UserPlus className="h-3.5 w-3.5" /> Сурагч бүртгэх</>}
              title="Шинэ сурагч бүртгэх"
              description="Сурагчийн нэвтрэх бүртгэл үүсч, анх нэвтрэхэд нууц үг солихыг шаардана."
              action={createStudentAction}
              submitLabel="Бүртгэх"
              triggerVariant="primary"
              size="lg"
            >
              <StudentFields />
              <Field label="Анхны нууц үг" hint="Дор хаяж 8 тэмдэгт, үсэг болон тоо агуулна." required>
                <Input name="password" type="text" required minLength={8} maxLength={72} autoComplete="off" placeholder="Жишээ: ZuvOffice#2026" />
              </Field>
            </ModalForm>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Идэвхтэй сурагч" value={statusCounts.ACTIVE} icon={Users} tone="emerald" href="/admin/students?status=ACTIVE" />
        <StatCard label="Түр зогссон" value={statusCounts.PAUSED} icon={GraduationCap} tone="amber" href="/admin/students?status=PAUSED" />
        <StatCard label="Төгссөн" value={statusCounts.GRADUATED} icon={GraduationCap} tone="sky" href="/admin/students?status=GRADUATED" />
        <StatCard label="Архивласан" value={archivedCount} icon={Trash2} tone="rose" href="/admin/students?status=ARCHIVED" />
      </div>

      <div className="mt-5">
        <SectionCard
          title={`Сурагчдын жагсаалт (${total})`}
          description="Нэр, имэйл, кодоор хайх боломжтой."
          bodyClassName="p-0 sm:p-0"
        >
          <form method="get" className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input name="q" defaultValue={q} placeholder="Нэр, имэйл, сурагчийн кодоор хайх..." className="pl-9" />
            </div>
            <Select name="status" defaultValue={status} className="sm:w-48">
              <option value="">Бүх идэвхтэй</option>
              <option value="ACTIVE">Идэвхтэй</option>
              <option value="PAUSED">Түр зогссон</option>
              <option value="GRADUATED">Төгссөн</option>
              <option value="ARCHIVED">Архивласан</option>
            </Select>
            <Button type="submit" size="sm" variant="primary" className="h-10">Хайх</Button>
            {(q || status) && (
              <Link href="/admin/students" className="inline-flex h-10 items-center justify-center rounded-lg px-3 text-[12.5px] font-semibold text-slate-500 hover:bg-slate-100">
                Цэвэрлэх
              </Link>
            )}
          </form>

          {rows.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="font-semibold text-slate-700">Сурагч олдсонгүй</p>
              <p className="mt-1 text-[13px] text-slate-500">Хайлтын нөхцөлийг өөрчлөх эсвэл шинэ сурагч бүртгэнэ үү.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Сурагч</th>
                    <th>Холбоо барих</th>
                    <th>Анги / Бүлэг</th>
                    <th>Асран хамгаалагч</th>
                    <th>Төлөв</th>
                    <th className="text-right">Үйлдэл</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((st) => {
                    const classes = classMap.get(st.id) ?? [];
                    const isArchived = Boolean(st.deletedAt);
                    return (
                      <tr key={st.id}>
                        <td>
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[11px] font-bold text-emerald-700">
                              {initials(st.firstName, st.lastName)}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-800">{fullName(st.lastName, st.firstName)}</p>
                              <p className="font-mono text-[11.5px] text-slate-400">{st.code}</p>
                            </div>
                          </div>
                        </td>
                        <td>
                          <p className="text-[12.5px] text-slate-600">{st.email}</p>
                          <p className="text-[12px] text-slate-400">{st.phone ?? "Утасгүй"}</p>
                        </td>
                        <td>
                          <p className="text-[12.5px] font-medium text-slate-700">{st.grade}</p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {classes.length === 0 ? (
                              <span className="text-[11.5px] text-slate-400">Бүлэггүй</span>
                            ) : (
                              classes.map((c) => (
                                <Link key={c.id} href={`/admin/classes/${c.id}`} className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 hover:bg-emerald-100">
                                  {c.name}
                                </Link>
                              ))
                            )}
                          </div>
                        </td>
                        <td>
                          <p className="text-[12.5px] text-slate-600">{st.guardianName ?? "—"}</p>
                          <p className="text-[12px] text-slate-400">{st.guardianRel ?? ""} {st.guardianPhone ? `· ${st.guardianPhone}` : ""}</p>
                        </td>
                        <td>
                          <Badge variant={isArchived ? "danger" : st.enrollmentStatus === "ACTIVE" ? "success" : st.enrollmentStatus === "PAUSED" ? "warning" : "info"}>
                            {isArchived ? "Архивласан" : ENROLLMENT_LABELS[st.enrollmentStatus]}
                          </Badge>
                          <p className="mt-1 text-[10.5px] text-slate-400">Бүртгэсэн: {formatDateShort(st.enrolledAt)}</p>
                        </td>
                        <td>
                          <div className="flex flex-wrap items-center justify-end gap-1">
                            <ModalForm
                              trigger={<><Pencil className="h-3.5 w-3.5" /> Засах</>}
                              triggerVariant="ghost"
                              triggerSize="xs"
                              title={`${fullName(st.lastName, st.firstName)} — мэдээлэл засах`}
                              action={updateStudentAction}
                              submitLabel="Хадгалах"
                              size="lg"
                            >
                              <input type="hidden" name="id" value={st.id} />
                              <StudentFields
                                defaults={{
                                  lastName: st.lastName,
                                  firstName: st.firstName,
                                  email: st.email,
                                  phone: st.phone ?? "",
                                  dateOfBirth: st.dob,
                                  grade: st.grade,
                                  guardianName: st.guardianName ?? "",
                                  guardianRelationship: st.guardianRel ?? "",
                                  guardianPhone: st.guardianPhone ?? "",
                                }}
                              />
                              <Field label="Бүртгэлийн төлөв" required>
                                <Select name="enrollmentStatus" defaultValue={isArchived ? "ARCHIVED" : st.enrollmentStatus}>
                                  <option value="ACTIVE">Идэвхтэй</option>
                                  <option value="PAUSED">Түр зогссон</option>
                                  <option value="GRADUATED">Төгссөн</option>
                                </Select>
                              </Field>
                            </ModalForm>
                            <ModalForm
                              trigger={<span title="Нууц үг шинэчлэх">Нууц үг</span>}
                              triggerVariant="ghost"
                              triggerSize="xs"
                              title="Нууц үг шинэчлэх"
                              description={`${fullName(st.lastName, st.firstName)} (${st.email}). Хуучин сесссүүд хаагдаж, дараагийн нэвтрэлтэд нууц үг солихыг шаардана.`}
                              action={adminResetPasswordAction}
                              submitLabel="Шинэчлэх"
                              size="md"
                            >
                              <input type="hidden" name="userId" value={st.userId} />
                              <Field label="Шинэ нууц үг" hint="8+ тэмдэгт, үсэг болон тоо." required>
                                <Input name="newPassword" type="text" required minLength={8} maxLength={72} autoComplete="off" />
                              </Field>
                            </ModalForm>
                            {isArchived ? (
                              <InlineAction action={restoreStudentAction} fields={{ id: st.id }} variant="secondary" size="xs" title="Сэргээх">
                                <RotateCcw className="h-3.5 w-3.5" /> Сэргээх
                              </InlineAction>
                            ) : (
                              <InlineAction
                                action={archiveStudentAction}
                                fields={{ id: st.id }}
                                variant="ghost"
                                size="xs"
                                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                confirm={`${fullName(st.lastName, st.firstName)}-г архивлах уу? Нэвтрэх эрх хаагдана.`}
                                title="Архивлах"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Архивлах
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
          <div className="px-5 pb-4 sm:px-6">
            <Pagination page={page} totalPages={totalPages} basePath="/admin/students" params={{ q: q || undefined, status: status || undefined }} />
          </div>
        </SectionCard>
      </div>

      <p className="mt-4 flex items-center gap-2 text-[12px] text-slate-400">
        <Plus className="h-3.5 w-3.5" /> Сурагч бүртгэгдсэний дараа бүлэгт нэмэхийн тулд «Бүлгүүд» хэсэгт орно уу.
      </p>
    </>
  );
}

function StudentFields({
  defaults,
}: {
  defaults?: {
    lastName: string;
    firstName: string;
    email: string;
    phone: string;
    dateOfBirth: string;
    grade: string;
    guardianName: string;
    guardianRelationship: string;
    guardianPhone: string;
  };
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Овог" required>
          <Input name="lastName" required maxLength={60} defaultValue={defaults?.lastName} autoComplete="off" />
        </Field>
        <Field label="Нэр" required>
          <Input name="firstName" required maxLength={60} defaultValue={defaults?.firstName} autoComplete="off" />
        </Field>
        <Field label="Имэйл" required>
          <Input name="email" type="email" required maxLength={160} defaultValue={defaults?.email} autoComplete="off" />
        </Field>
        <Field label="Утас">
          <Input name="phone" type="tel" maxLength={18} defaultValue={defaults?.phone} placeholder="99112233" autoComplete="off" />
        </Field>
        <Field label="Төрсөн огноо" required>
          <Input name="dateOfBirth" type="date" required defaultValue={defaults?.dateOfBirth} />
        </Field>
        <Field label="Анги / Бүлэг" required hint="Жишээ: 6-р анги, 11-р анги">
          <Input name="grade" required maxLength={40} defaultValue={defaults?.grade} placeholder="6-р анги" />
        </Field>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
        <p className="mb-3 text-[12px] font-bold uppercase tracking-wider text-slate-500">Асран хамгаалагч</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Асран хамгаалагчийн нэр" required className="sm:col-span-2">
            <Input name="guardianName" required maxLength={100} defaultValue={defaults?.guardianName} autoComplete="off" />
          </Field>
          <Field label="Хамаарал" required>
            <Input name="guardianRelationship" required maxLength={40} defaultValue={defaults?.guardianRelationship ?? "Эцэг эх"} placeholder="Ээж, аав, ах..." />
          </Field>
          <Field label="Асран хамгаалагчийн утас" required>
            <Input name="guardianPhone" type="tel" required maxLength={18} defaultValue={defaults?.guardianPhone} placeholder="99114455" />
          </Field>
        </div>
      </div>
    </>
  );
}
