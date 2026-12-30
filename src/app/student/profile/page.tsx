import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { Award, BadgeCheck, BellRing, CreditCard, ExternalLink, KeyRound, ScrollText, ShieldCheck, UserRound, Users } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireStudentPage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard } from "@/components/portal/ui";
import { StandaloneForm } from "@/components/portal/action-form";
import { Field, Input, Checkbox } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { updateOwnProfileAction } from "@/app/actions/profile";
import { changeOwnPasswordAction } from "@/app/actions/auth";
import { ENROLLMENT_LABELS, INVOICE_STATUS_LABELS, PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { formatDate, formatDateShort, formatDateTime, formatMnt, todayISO } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Профайл" };

export default async function StudentProfilePage() {
  const { user, student } = await requireStudentPage();
  const db = await getDb();
  const today = todayISO();

  const [meRows, guardians, invoices, payments, certificates] = await Promise.all([
    db.select().from(s.users).where(eq(s.users.id, user.userId)).limit(1),
    db.select().from(s.guardians).where(eq(s.guardians.studentId, student.id)).orderBy(desc(s.guardians.isPrimary)),
    db
      .select({
        id: s.invoices.id,
        title: s.invoices.title,
        amount: s.invoices.amount,
        dueDate: s.invoices.dueDate,
        status: s.invoices.status,
        createdAt: s.invoices.createdAt,
        paid: sql<string>`coalesce((select sum(${s.payments.amount}) from ${s.payments} where ${s.payments.invoiceId} = ${s.invoices.id}), 0)`,
      })
      .from(s.invoices)
      .where(eq(s.invoices.studentId, student.id))
      .orderBy(desc(s.invoices.createdAt))
      .limit(50),
    db
      .select({
        id: s.payments.id,
        amount: s.payments.amount,
        method: s.payments.method,
        paidAt: s.payments.paidAt,
        reference: s.payments.reference,
        invoiceTitle: s.invoices.title,
      })
      .from(s.payments)
      .innerJoin(s.invoices, eq(s.payments.invoiceId, s.invoices.id))
      .where(eq(s.invoices.studentId, student.id))
      .orderBy(desc(s.payments.paidAt))
      .limit(30),
    db
      .select({
        id: s.certificates.id,
        number: s.certificates.certificateNumber,
        title: s.certificates.title,
        description: s.certificates.description,
        issuedAt: s.certificates.issuedAt,
        courseTitle: s.courses.title,
      })
      .from(s.certificates)
      .leftJoin(s.courses, eq(s.certificates.courseId, s.courses.id))
      .where(eq(s.certificates.studentId, student.id))
      .orderBy(desc(s.certificates.issuedAt)),
  ]);

  const me = meRows[0];
  const prefs = (me?.notificationPrefs ?? { email: false, inApp: true, deadlines: true, grades: true }) as {
    email?: boolean;
    inApp?: boolean;
    deadlines?: boolean;
    grades?: boolean;
  };
  const outstanding = invoices.filter((i) => i.status === "UNPAID" || i.status === "PARTIAL").reduce((sum, i) => sum + Math.max(0, i.amount - Number(i.paid)), 0);

  return (
    <>
      <PageHeading
        icon={UserRound}
        title="Профайл"
        description="Хувийн мэдээлэл, мэдэгдлийн тохиргоо, нууц үг, төлбөр болон сертификатын мэдээлэл."
      />

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <SectionCard title="Хувийн мэдээлэл" description="Нэр, утас, мэдэгдлийн тохиргоог шинэчилнэ. Төрсөн огноо, анги зэрэг мэдээллийг захиргаагаар засуулна.">
            <StandaloneForm action={updateOwnProfileAction} submitLabel="Хадгалах" footerClassName="justify-end">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Овог" required>
                  <Input name="lastName" required minLength={1} maxLength={80} defaultValue={me?.lastName ?? ""} autoComplete="family-name" />
                </Field>
                <Field label="Нэр" required>
                  <Input name="firstName" required minLength={1} maxLength={80} defaultValue={me?.firstName ?? ""} autoComplete="given-name" />
                </Field>
                <Field label="Имэйл" hint="Нэвтрэх имэйл хаяг (захиргаагаар солигдоно).">
                  <Input value={me?.email ?? ""} disabled readOnly className="bg-slate-50 text-slate-500" />
                </Field>
                <Field label="Утас">
                  <Input name="phone" maxLength={24} defaultValue={me?.phone ?? ""} placeholder="8806 2134" autoComplete="tel" />
                </Field>
                <Field label="Төрсөн огноо">
                  <Input value={formatDate(student.dateOfBirth)} disabled readOnly className="bg-slate-50 text-slate-500" />
                </Field>
                <Field label="Анги / түвшин">
                  <Input value={student.grade} disabled readOnly className="bg-slate-50 text-slate-500" />
                </Field>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="mb-3 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-slate-400">
                  <BellRing className="h-3.5 w-3.5" /> Мэдэгдлийн тохиргоо
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-[13px] font-medium text-slate-700">
                    <Checkbox name="prefInApp" defaultChecked={prefs.inApp ?? true} />
                    Системийн мэдэгдэл (портал дотор)
                  </label>
                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-[13px] font-medium text-slate-700">
                    <Checkbox name="prefEmail" defaultChecked={prefs.email ?? false} />
                    Имэйл мэдэгдэл
                  </label>
                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-[13px] font-medium text-slate-700">
                    <Checkbox name="prefDeadlines" defaultChecked={prefs.deadlines ?? true} />
                    Даалгаврын хугацааны сануулга
                  </label>
                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-[13px] font-medium text-slate-700">
                    <Checkbox name="prefGrades" defaultChecked={prefs.grades ?? true} />
                    Дүн, үнэлгээний мэдэгдэл
                  </label>
                </div>
              </div>
            </StandaloneForm>
          </SectionCard>

          <SectionCard title={`Миний сертификатууд (${certificates.length})`} description="ЗӨВ ОФФИС-ийн олгосон сертификатууд. Баталгаажуулах хуудсаар PDF хэлбэрээр хэвлэж болно." bodyClassName="p-0 sm:p-0">
            {certificates.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <ScrollText className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm text-slate-500">Одоогоор сертификат олгогдоогүй байна.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {certificates.map((c) => (
                  <li key={c.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="success"><Award className="h-3 w-3" /> Сертификат</Badge>
                        <span className="font-mono text-[11px] font-semibold text-slate-400">{c.number}</span>
                      </div>
                      <p className="mt-1 text-[13.5px] font-semibold text-slate-800">{c.title}</p>
                      <p className="text-[12px] text-slate-500">{c.courseTitle ?? "Ерөнхий"} · {formatDate(c.issuedAt)}</p>
                    </div>
                    <Link href={`/verify/${c.number}`} target="_blank" className="inline-flex h-8 shrink-0 items-center gap-1.5 self-start rounded-lg bg-emerald-50 px-3 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-100 sm:self-center">
                      <ExternalLink className="h-3.5 w-3.5" /> Нээх / хэвлэх
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard title={`Төлбөрийн мэдээлэл (${invoices.length})`} description="Нэхэмжлэл болон төлбөрийн түүх. Төлбөр бүртгэгдэхэд энд шинэчлэгдэнэ." bodyClassName="p-0 sm:p-0">
            {invoices.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-slate-500">Нэхэмжлэл байхгүй байна.</p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Нэхэмжлэл</th>
                        <th>Дүн</th>
                        <th>Төлсөн</th>
                        <th>Төлөх хугацаа</th>
                        <th>Төлөв</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv) => {
                        const paid = Number(inv.paid);
                        const overdue = inv.dueDate < today && (inv.status === "UNPAID" || inv.status === "PARTIAL");
                        return (
                          <tr key={inv.id}>
                            <td className="max-w-[200px]">
                              <p className="text-[12.5px] font-medium text-slate-700">{inv.title}</p>
                              <p className="text-[11px] text-slate-400">{formatDate(inv.createdAt)}</p>
                            </td>
                            <td className="whitespace-nowrap text-[12.5px] font-semibold tabular-nums text-slate-800">{formatMnt(inv.amount)}</td>
                            <td className="whitespace-nowrap text-[12.5px] tabular-nums text-slate-600">{formatMnt(paid)}</td>
                            <td className="whitespace-nowrap">
                              <span className={`text-[12px] ${overdue ? "font-semibold text-rose-600" : "text-slate-600"}`}>{formatDateShort(inv.dueDate)}</span>
                              {overdue && <span className="block text-[10.5px] font-semibold text-rose-500">Хугацаа хэтэрсэн</span>}
                            </td>
                            <td>
                              <Badge variant={inv.status === "PAID" ? "success" : inv.status === "PARTIAL" ? "info" : inv.status === "VOID" ? "neutral" : "warning"}>
                                {INVOICE_STATUS_LABELS[inv.status]}
                              </Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {payments.length > 0 && (
                  <div className="border-t border-slate-100 px-5 py-4 sm:px-6">
                    <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <CreditCard className="h-3.5 w-3.5" /> Сүүлийн төлбөрүүд
                    </p>
                    <ul className="space-y-2">
                      {payments.slice(0, 8).map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-[12.5px]">
                          <span className="min-w-0 truncate text-slate-600">
                            <span className="font-semibold text-slate-700">{formatDateShort(p.paidAt)}</span> · {PAYMENT_METHOD_LABELS[p.method]} · {p.invoiceTitle}
                            {p.reference ? ` · ${p.reference}` : ""}
                          </span>
                          <span className="shrink-0 font-bold tabular-nums text-emerald-700">+{formatMnt(p.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard title="Сурагчийн мэдээлэл">
            <dl className="space-y-3 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Сурагчийн код</dt>
                <dd className="font-mono text-[12px] font-semibold text-slate-700">{student.studentCode}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Нэр</dt>
                <dd className="text-right font-semibold text-slate-800">{fullName(student.userId ? me?.lastName ?? "" : "", me?.firstName ?? "")}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Анги / түвшин</dt>
                <dd className="text-right text-slate-700">{student.grade}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Элссэн огноо</dt>
                <dd className="text-right text-slate-700">{student.enrolledAt ? formatDate(student.enrolledAt) : "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Төлөв</dt>
                <dd><Badge variant={student.enrollmentStatus === "ACTIVE" ? "success" : "neutral"}>{ENROLLMENT_LABELS[student.enrollmentStatus]}</Badge></dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Имэйл</dt>
                <dd className="text-right text-[12px] text-slate-700">{me?.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">2FA</dt>
                <dd>
                  {me?.twoFactorEnabled ? (
                    <Badge variant="success"><BadgeCheck className="h-3 w-3" /> Идэвхтэй</Badge>
                  ) : (
                    <Badge variant="neutral">Идэвхгүй</Badge>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <dt className="text-slate-500">Төлөх үлдэгдэл</dt>
                <dd className={`text-right font-bold tabular-nums ${outstanding > 0 ? "text-amber-700" : "text-emerald-700"}`}>{formatMnt(outstanding)}</dd>
              </div>
            </dl>
          </SectionCard>

          <SectionCard title="Асран хамгаалагч" description="Яаралтай холбогдох мэдээлэл. Өөрчлөх бол захиргаанд хандана уу.">
            {guardians.length === 0 ? (
              <p className="flex items-center gap-2 text-[12.5px] text-slate-500"><Users className="h-4 w-4 text-slate-300" /> Асран хамгаалагчийн мэдээлэл бүртгэгдээгүй.</p>
            ) : (
              <ul className="space-y-2.5">
                {guardians.map((g) => (
                  <li key={g.id} className="rounded-xl bg-slate-50 px-3.5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-slate-800">{g.fullName}</p>
                      {g.isPrimary && <Badge variant="outline">Үндсэн</Badge>}
                    </div>
                    <p className="mt-0.5 text-[12px] text-slate-500">{g.relationship} · {g.phone}{g.email ? ` · ${g.email}` : ""}</p>
                    {g.isEmergencyContact && <p className="mt-1 text-[11px] font-semibold text-emerald-700">Яаралтай холбоо барих</p>}
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="Нууц үг солих" description="Аюулгүй байдлын үүднээс тогтмол солихыг зөвлөнө.">
            <StandaloneForm action={changeOwnPasswordAction} submitLabel="Нууц үг солих" pendingText="Солиж байна..." footerClassName="justify-end">
              <Field label="Одоогийн нууц үг" required>
                <Input name="currentPassword" type="password" required autoComplete="current-password" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Шинэ нууц үг" required hint="8+ тэмдэгт, үсэг болон тоо.">
                  <Input name="newPassword" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
                </Field>
                <Field label="Шинэ нууц үг давтах" required>
                  <Input name="confirmPassword" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
                </Field>
              </div>
            </StandaloneForm>
          </SectionCard>

          <SectionCard title="Аюулгүй байдлын зөвлөмж">
            <ul className="space-y-2 text-[12.5px] leading-relaxed text-slate-500">
              <li className="flex gap-2"><KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Нууц үгээ бусдад бүү дамжуул. Нэвтрэх мэдээллээ мартвал захиргаанд хандана уу.</li>
              <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Та зөвхөн өөрийн дүн, ирц, даалгаврын мэдээллийг харна.</li>
              <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Нийтийн компьютерээс гарсны дараа «Гарах» товчийг дарна уу.</li>
            </ul>
          </SectionCard>
        </div>
      </div>
      <p className="mt-4 text-[12px] text-slate-400">Сүүлд нэвтэрсэн: {me?.lastLoginAt ? formatDateTime(me.lastLoginAt) : "—"}</p>
    </>
  );
}
