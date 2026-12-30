import Link from "next/link";
import { and, count, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { BookOpen, Globe2, KeyRound, Pencil, RotateCcw, Trash2, UserPlus, Users } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { ModalForm, InlineAction } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import {
  adminResetPasswordAction,
  archiveTeacherAction,
  createTeacherAction,
  restoreTeacherAction,
  updateTeacherAction,
} from "@/app/actions/admin-people";
import { formatDate } from "@/lib/format";
import { fullName, initials } from "@/lib/utils";

export const metadata = { title: "Багш нар" };

export default async function AdminTeachersPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  await requireRolePage("ADMIN");
  const { view } = await searchParams;
  const archived = view === "archived";
  const db = await getDb();

  const [rows, classCounts, courseCounts, totalActive, totalArchived] = await Promise.all([
    db
      .select({
        id: s.teachers.id,
        userId: s.teachers.userId,
        code: s.teachers.teacherCode,
        specialization: s.teachers.specialization,
        bio: s.teachers.bio,
        qualifications: s.teachers.qualifications,
        isPublic: s.teachers.isPublic,
        deletedAt: s.teachers.deletedAt,
        createdAt: s.teachers.createdAt,
        firstName: s.users.firstName,
        lastName: s.users.lastName,
        email: s.users.email,
        phone: s.users.phone,
        userStatus: s.users.status,
        lastLoginAt: s.users.lastLoginAt,
      })
      .from(s.teachers)
      .innerJoin(s.users, eq(s.teachers.userId, s.users.id))
      .where(archived ? isNotNull(s.teachers.deletedAt) : isNull(s.teachers.deletedAt))
      .orderBy(sql`${s.teachers.createdAt} asc`),
    db
      .select({ teacherId: s.classes.teacherId, v: count() })
      .from(s.classes)
      .where(and(isNull(s.classes.deletedAt), sql`${s.classes.teacherId} is not null`))
      .groupBy(s.classes.teacherId),
    db
      .select({ teacherId: s.courses.teacherId, v: count() })
      .from(s.courses)
      .where(and(isNull(s.courses.deletedAt), sql`${s.courses.teacherId} is not null`))
      .groupBy(s.courses.teacherId),
    db
      .select({ v: count() })
      .from(s.teachers)
      .where(isNull(s.teachers.deletedAt)),
    db
      .select({ v: count() })
      .from(s.teachers)
      .where(isNotNull(s.teachers.deletedAt)),
  ]);

  const classMap = new Map(classCounts.map((c) => [c.teacherId, Number(c.v)]));
  const courseMap = new Map(courseCounts.map((c) => [c.teacherId, Number(c.v)]));

  const teacherFormFields = (defaults?: (typeof rows)[number]) => (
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
          <Input name="phone" type="tel" maxLength={18} defaultValue={defaults?.phone ?? ""} placeholder="99112233" />
        </Field>
        <Field label="Мэргэшил / чиглэл" className="sm:col-span-2">
          <Input name="specialization" maxLength={120} defaultValue={defaults?.specialization ?? ""} placeholder="Жишээ: Математик, IELTS, Программчлал" />
        </Field>
        <Field label="Боловсрол / мэргэжлийн зэрэг" className="sm:col-span-2">
          <Input name="qualifications" maxLength={300} defaultValue={defaults?.qualifications ?? ""} placeholder="Жишээ: МУБИС, Математикийн багш, магистр" />
        </Field>
        <Field label="Танилцуулга" hint="Нийтийн «Багш нар» хуудсанд харагдана." className="sm:col-span-2">
          <Textarea name="bio" maxLength={1500} defaultValue={defaults?.bio ?? ""} rows={4} placeholder="Багшийн туршлага, заах арга зүй, амжилтын тухай товч..." />
        </Field>
      </div>
    </>
  );

  return (
    <>
      <PageHeading
        icon={Users}
        title="Багш нар"
        description="Багшийн бүртгэл, порталын нэвтрэх эрх, нийтийн профайлыг удирдана."
        actions={
          <ModalForm
            trigger={<><UserPlus className="h-3.5 w-3.5" /> Багш бүртгэх</>}
            title="Шинэ багшийн бүртгэл үүсгэх"
            description="Багш порталд нэвтрэх бүртгэлтэй болно. Анхны нэвтрэлтэд нууц үг солихыг шаардана."
            action={createTeacherAction}
            submitLabel="Бүртгэх"
            triggerVariant="primary"
            size="lg"
          >
            {teacherFormFields()}
            <Field label="Анхны нууц үг" hint="Дор хаяж 8 тэмдэгт, үсэг болон тоо агуулна." required>
              <Input name="password" type="text" required minLength={8} maxLength={72} autoComplete="off" placeholder="Жишээ: Bagsh#2026" />
            </Field>
          </ModalForm>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Идэвхтэй багш" value={Number(totalActive[0]?.v ?? 0)} icon={Users} tone="emerald" href="/admin/teachers" />
        <StatCard label="Архивласан" value={Number(totalArchived[0]?.v ?? 0)} icon={Trash2} tone="rose" href="/admin/teachers?view=archived" />
        <StatCard label="Нийтэд харагдаж буй" value={rows.filter((r) => r.isPublic && !r.deletedAt).length} icon={Globe2} tone="sky" />
      </div>

      <div className="mt-5 flex items-center gap-2 text-[13px]">
        <Link href="/admin/teachers" className={`rounded-lg px-3 py-1.5 font-semibold ${!archived ? "bg-brand-dark text-white" : "text-slate-500 hover:bg-slate-100"}`}>
          Идэвхтэй
        </Link>
        <Link href="/admin/teachers?view=archived" className={`rounded-lg px-3 py-1.5 font-semibold ${archived ? "bg-brand-dark text-white" : "text-slate-500 hover:bg-slate-100"}`}>
          Архивласан
        </Link>
      </div>

      <div className="mt-4">
        <SectionCard title={archived ? "Архивласан багш нар" : "Багш нарын жагсаалт"} bodyClassName="p-0 sm:p-0">
          {rows.length === 0 ? (
            <p className="px-6 py-14 text-center text-sm text-slate-500">Багш бүртгэгдээгүй байна.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Багш</th>
                    <th>Мэргэшил</th>
                    <th>Холбоо барих</th>
                    <th>Ачаалал</th>
                    <th>Төлөв</th>
                    <th className="text-right">Үйлдэл</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => {
                    const isArchived = Boolean(t.deletedAt);
                    return (
                      <tr key={t.id}>
                        <td>
                          <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-deeper text-[12px] font-bold text-brand-lime">
                              {initials(t.firstName, t.lastName)}
                            </span>
                            <div>
                              <p className="font-semibold text-slate-800">{fullName(t.lastName, t.firstName)}</p>
                              <p className="font-mono text-[11.5px] text-slate-400">{t.code}</p>
                            </div>
                          </div>
                        </td>
                        <td>
                          <p className="max-w-[220px] text-[12.5px] text-slate-600">{t.specialization || "—"}</p>
                          <p className="mt-0.5 text-[11.5px] text-slate-400">{t.qualifications || ""}</p>
                        </td>
                        <td>
                          <p className="text-[12.5px] text-slate-600">{t.email}</p>
                          <p className="text-[12px] text-slate-400">{t.phone ?? "Утасгүй"}</p>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11.5px] font-semibold text-emerald-700">
                              <BookOpen className="h-3 w-3" /> {classMap.get(t.id) ?? 0} бүлэг
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2 py-1 text-[11.5px] font-semibold text-sky-700">
                              {courseMap.get(t.id) ?? 0} сургалт
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="flex flex-col items-start gap-1">
                            <Badge variant={isArchived ? "danger" : "success"}>{isArchived ? "Архивласан" : "Идэвхтэй"}</Badge>
                            {t.isPublic && !isArchived && <Badge variant="info"><Globe2 className="h-3 w-3" /> Нийтэд харагдана</Badge>}
                            <span className="text-[10.5px] text-slate-400">Сүүлд нэвтэрсэн: {t.lastLoginAt ? formatDate(t.lastLoginAt) : "—"}</span>
                          </div>
                        </td>
                        <td>
                          <div className="flex flex-wrap items-center justify-end gap-1">
                            <ModalForm
                              trigger={<><Pencil className="h-3.5 w-3.5" /> Засах</>}
                              triggerVariant="ghost"
                              triggerSize="xs"
                              title={`${fullName(t.lastName, t.firstName)} — засах`}
                              action={updateTeacherAction}
                              submitLabel="Хадгалах"
                              size="lg"
                            >
                              <input type="hidden" name="id" value={t.id} />
                              {teacherFormFields(t)}
                              <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-[13px] font-medium text-slate-700">
                                <Checkbox name="isPublic" defaultChecked={t.isPublic} />
                                Нийтийн «Багш нар» хуудсанд профайлыг харуулах
                              </label>
                            </ModalForm>
                            <ModalForm
                              trigger={<><KeyRound className="h-3.5 w-3.5" /> Нууц үг</>}
                              triggerVariant="ghost"
                              triggerSize="xs"
                              title="Нууц үг шинэчлэх"
                              description={`${fullName(t.lastName, t.firstName)} (${t.email}). Бүх идэвхтэй сесс хаагдана.`}
                              action={adminResetPasswordAction}
                              submitLabel="Шинэчлэх"
                              size="md"
                            >
                              <input type="hidden" name="userId" value={t.userId} />
                              <Field label="Шинэ нууц үг" required>
                                <Input name="newPassword" type="text" required minLength={8} maxLength={72} autoComplete="off" />
                              </Field>
                            </ModalForm>
                            {isArchived ? (
                              <InlineAction action={restoreTeacherAction} fields={{ id: t.id }} variant="secondary" size="xs">
                                <RotateCcw className="h-3.5 w-3.5" /> Сэргээх
                              </InlineAction>
                            ) : (
                              <InlineAction
                                action={archiveTeacherAction}
                                fields={{ id: t.id }}
                                variant="ghost"
                                size="xs"
                                className="text-rose-600 hover:bg-rose-50"
                                confirm={`${fullName(t.lastName, t.firstName)}-г архивлах уу? Портал нэвтрэх эрх хаагдана.`}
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
        </SectionCard>
      </div>
    </>
  );
}
