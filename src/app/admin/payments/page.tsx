import Link from "next/link";
import { and, count, desc, eq, ne, sql, type SQL } from "drizzle-orm";
import { AlertTriangle, Banknote, CreditCard, Download, Plus, ReceiptText, Ban, Wallet } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard, Pagination } from "@/components/portal/ui";
import { ModalForm, InlineAction } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { createInvoiceAction, recordPaymentAction, voidInvoiceAction } from "@/app/actions/admin-finance";
import { INVOICE_STATUS_LABELS, PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { addDaysISO, formatDate, formatDateShort, formatMnt, todayISO } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Төлбөр" };

type SP = Promise<{ status?: string; page?: string }>;
const PAGE_SIZE = 15;

export default async function AdminPaymentsPage({ searchParams }: { searchParams: SP }) {
  await requireRolePage("ADMIN");
  const params = await searchParams;
  const db = await getDb();
  const today = todayISO();
  const status = (params.status ?? "").toUpperCase();
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const allowed = ["UNPAID", "PARTIAL", "PAID", "VOID"];
  const conds: SQL[] = [];
  if (allowed.includes(status)) conds.push(eq(s.invoices.status, status as "UNPAID"));
  const where = conds.length ? and(...conds) : undefined;

  const [students, invoiceRows, totalRow, statusRows, paymentRows, allInvoices] = await Promise.all([
    db
      .select({ id: s.students.id, code: s.students.studentCode, lastName: s.users.lastName, firstName: s.users.firstName, grade: s.students.grade })
      .from(s.students)
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .where(and(sql`${s.students.deletedAt} is null`, eq(s.students.enrollmentStatus, "ACTIVE")))
      .orderBy(sql`${s.users.lastName} asc`),
    db
      .select({
        id: s.invoices.id,
        studentId: s.invoices.studentId,
        title: s.invoices.title,
        amount: s.invoices.amount,
        dueDate: s.invoices.dueDate,
        status: s.invoices.status,
        createdAt: s.invoices.createdAt,
        studentLast: s.users.lastName,
        studentFirst: s.users.firstName,
        studentCode: s.students.studentCode,
        paid: sql<string>`coalesce((select sum(${s.payments.amount}) from ${s.payments} where ${s.payments.invoiceId} = ${s.invoices.id}), 0)`,
      })
      .from(s.invoices)
      .innerJoin(s.students, eq(s.invoices.studentId, s.students.id))
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .where(where)
      .orderBy(desc(s.invoices.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ v: count() }).from(s.invoices).where(where),
    db.select({ status: s.invoices.status, v: count(), total: sql<string>`coalesce(sum(${s.invoices.amount}), 0)` }).from(s.invoices).groupBy(s.invoices.status),
    db
      .select({
        id: s.payments.id,
        invoiceId: s.payments.invoiceId,
        amount: s.payments.amount,
        method: s.payments.method,
        reference: s.payments.reference,
        note: s.payments.note,
        paidAt: s.payments.paidAt,
        createdAt: s.payments.createdAt,
        invoiceTitle: s.invoices.title,
        studentLast: s.users.lastName,
        studentFirst: s.users.firstName,
        recordedLast: s.users.lastName,
      })
      .from(s.payments)
      .innerJoin(s.invoices, eq(s.payments.invoiceId, s.invoices.id))
      .innerJoin(s.students, eq(s.invoices.studentId, s.students.id))
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .orderBy(desc(s.payments.createdAt))
      .limit(12),
    db
      .select({
        id: s.invoices.id,
        studentId: s.invoices.studentId,
        title: s.invoices.title,
        amount: s.invoices.amount,
        dueDate: s.invoices.dueDate,
        status: s.invoices.status,
        studentLast: s.users.lastName,
        studentFirst: s.users.firstName,
        paid: sql<string>`coalesce((select sum(${s.payments.amount}) from ${s.payments} where ${s.payments.invoiceId} = ${s.invoices.id}), 0)`,
      })
      .from(s.invoices)
      .innerJoin(s.students, eq(s.invoices.studentId, s.students.id))
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .where(ne(s.invoices.status, "VOID"))
      .orderBy(sql`${s.invoices.dueDate} asc`),
  ]);

  const total = Number(totalRow[0]?.v ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const sumStatus = (st: string) => Number(statusRows.find((r) => r.status === st)?.v ?? 0);

  const outstanding = allInvoices
    .filter((i) => i.status === "UNPAID" || i.status === "PARTIAL")
    .reduce((sum, i) => sum + Math.max(0, i.amount - Number(i.paid)), 0);
  const overdue = allInvoices.filter((i) => (i.status === "UNPAID" || i.status === "PARTIAL") && i.dueDate < today);
  const overdueTotal = overdue.reduce((sum, i) => sum + Math.max(0, i.amount - Number(i.paid)), 0);
  const paidRows = paymentRows;
  const payable = allInvoices.filter((i) => i.status === "UNPAID" || i.status === "PARTIAL");
  const defaultDue = addDaysISO(today, 7);

  return (
    <>
      <PageHeading
        icon={CreditCard}
        title="Төлбөр ба нэхэмжлэл"
        description="Сурагчдын төлбөрийн нэхэмжлэл үүсгэх, бүртгэгдсэн төлбөрийг бүртгэх, үлдэгдлийг хянана. Хэсэгчилсэн төлбөр дэмжигдэнэ."
        actions={
          <>
            <a href="/api/export?type=finance" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-900/15 bg-white px-3.5 text-[13px] font-semibold text-brand-deeper hover:bg-emerald-50/60">
              <Download className="h-3.5 w-3.5" /> CSV татах
            </a>
            <ModalForm
              trigger={<><Plus className="h-3.5 w-3.5" /> Шинэ нэхэмжлэл</>}
              triggerVariant="primary"
              title="Шинэ нэхэмжлэл үүсгэх"
              description="Нэхэмжлэл үүсэхэд сурагчид мэдэгдэл очно."
              action={createInvoiceAction}
              submitLabel="Үүсгэх"
              size="md"
            >
              <Field label="Сурагч" required>
                <Select name="studentId" required defaultValue="">
                  <option value="">Сурагч сонгоно уу</option>
                  {students.map((st) => <option key={st.id} value={st.id}>{fullName(st.lastName, st.firstName)} · {st.grade} · {st.code}</option>)}
                </Select>
              </Field>
              <Field label="Төлбөрийн нэр" required>
                <Input name="title" required maxLength={160} placeholder="Жишээ: 2026 оны 3-р сарын сургалтын төлбөр" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Дүн (₮)" required>
                  <Input name="amount" type="number" min={1} step={1000} required placeholder="300000" />
                </Field>
                <Field label="Төлөх хугацаа" required>
                  <Input name="dueDate" type="date" required defaultValue={defaultDue} />
                </Field>
              </div>
            </ModalForm>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Нийт үлдэгдэл авлага" value={formatMnt(outstanding)} hint={`${payable.length} нэхэмжлэл`} icon={Wallet} tone="emerald" />
        <StatCard label="Хугацаа хэтэрсэн" value={formatMnt(overdueTotal)} hint={`${overdue.length} нэхэмжлэл`} icon={AlertTriangle} tone={overdue.length ? "rose" : "emerald"} href="/admin/payments?status=UNPAID" />
        <StatCard label="Бүрэн төлөгдсөн" value={sumStatus("PAID")} hint={formatMnt(Number(statusRows.find((r) => r.status === "PAID")?.total ?? 0))} icon={Banknote} tone="sky" href="/admin/payments?status=PAID" />
        <StatCard label="Хүчингүй" value={sumStatus("VOID")} icon={Ban} tone="amber" href="/admin/payments?status=VOID" />
      </div>

      {overdue.length > 0 && (
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-[13px] text-amber-900">
          <p className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>{overdue.length} нэхэмжлэлийн</strong> төлөх хугацаа хэтэрсэн, нийт {formatMnt(overdueTotal)}. Сурагч/асран хамгаалагчтай холбогдож, төлбөр бүртгэнэ үү.
            </span>
          </p>
        </div>
      )}

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <SectionCard title={`Нэхэмжлэлүүд (${total})`} bodyClassName="p-0 sm:p-0">
            <div className="flex flex-wrap gap-1.5 border-b border-slate-100 px-5 py-3.5 sm:px-6">
              <Link href="/admin/payments" className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold ${!status ? "bg-brand-dark text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Бүгд</Link>
              {allowed.map((st) => (
                <Link key={st} href={`/admin/payments?status=${st}`} className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold ${status === st ? "bg-brand-dark text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                  {INVOICE_STATUS_LABELS[st]} ({sumStatus(st)})
                </Link>
              ))}
            </div>
            {invoiceRows.length === 0 ? (
              <p className="px-6 py-14 text-center text-sm text-slate-500">Нэхэмжлэл олдсонгүй.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Сурагч</th>
                      <th>Нэхэмжлэл</th>
                      <th>Дүн / Төлсөн</th>
                      <th>Хугацаа</th>
                      <th>Төлөв</th>
                      <th className="text-right">Үйлдэл</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoiceRows.map((inv) => {
                      const paid = Number(inv.paid);
                      const remaining = Math.max(0, inv.amount - paid);
                      const isOverdue = remaining > 0 && inv.status !== "VOID" && inv.dueDate < today;
                      const canPay = inv.status !== "VOID" && inv.status !== "PAID" && remaining > 0;
                      return (
                        <tr key={inv.id}>
                          <td>
                            <p className="font-semibold text-slate-800">{fullName(inv.studentLast, inv.studentFirst)}</p>
                            <p className="font-mono text-[11px] text-slate-400">{inv.studentCode}</p>
                          </td>
                          <td className="max-w-[200px]">
                            <p className="text-[12.5px] font-medium text-slate-700">{inv.title}</p>
                            <p className="text-[11px] text-slate-400">{formatDate(inv.createdAt)}</p>
                          </td>
                          <td>
                            <p className="text-[12.5px] font-semibold tabular-nums text-slate-800">{formatMnt(inv.amount)}</p>
                            <p className="text-[11.5px] tabular-nums text-slate-500">Төлсөн: {formatMnt(paid)}{canPay ? ` · Үлдэгдэл: ${formatMnt(remaining)}` : ""}</p>
                          </td>
                          <td className="whitespace-nowrap">
                            <p className={`text-[12px] ${isOverdue ? "font-semibold text-rose-600" : "text-slate-600"}`}>{formatDateShort(inv.dueDate)}</p>
                            {isOverdue && <p className="text-[10.5px] font-semibold text-rose-500">Хугацаа хэтэрсэн</p>}
                          </td>
                          <td><Badge variant={inv.status === "PAID" ? "success" : inv.status === "PARTIAL" ? "info" : inv.status === "VOID" ? "neutral" : "warning"}>{INVOICE_STATUS_LABELS[inv.status]}</Badge></td>
                          <td>
                            <div className="flex flex-wrap items-center justify-end gap-1">
                              {canPay && (
                                <ModalForm
                                  trigger={<><Banknote className="h-3.5 w-3.5" /> Төлбөр бүртгэх</>}
                                  triggerVariant="secondary"
                                  triggerSize="xs"
                                  title="Төлбөр бүртгэх"
                                  description={`${fullName(inv.studentLast, inv.studentFirst)} · «${inv.title}» · Үлдэгдэл ${formatMnt(remaining)}`}
                                  action={recordPaymentAction}
                                  submitLabel="Бүртгэх"
                                  size="md"
                                >
                                  <input type="hidden" name="invoiceId" value={inv.id} />
                                  <div className="grid gap-4 sm:grid-cols-2">
                                    <Field label="Төлсөн дүн (₮)" required hint={`Хамгийн ихдээ ${formatMnt(remaining)}`}>
                                      <Input name="amount" type="number" min={1} max={remaining} step={500} required defaultValue={remaining} />
                                    </Field>
                                    <Field label="Төлбөрийн хэлбэр" required>
                                      <Select name="method" defaultValue="CASH">
                                        {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                      </Select>
                                    </Field>
                                    <Field label="Төлсөн огноо" required>
                                      <Input name="paidAt" type="date" required max={today} defaultValue={today} />
                                    </Field>
                                    <Field label="Гүйлгээний дугаар / баримт">
                                      <Input name="reference" maxLength={100} placeholder="Банкны гүйлгээний дугаар" />
                                    </Field>
                                    <Field label="Тэмдэглэл" className="sm:col-span-2">
                                      <Textarea name="note" maxLength={300} rows={2} placeholder="Нэмэлт тайлбар" />
                                    </Field>
                                  </div>
                                </ModalForm>
                              )}
                              {inv.status !== "VOID" && (
                                <InlineAction action={voidInvoiceAction} fields={{ id: inv.id }} variant="ghost" size="xs" className="text-rose-600 hover:bg-rose-50" confirm={`«${inv.title}» нэхэмжлэлийг хүчингүй болгох уу?${paid > 0 ? " Бүртгэгдсэн төлбөр хэвээр үлдэнэ." : ""}`} label="Нэхэмжлэл хүчингүй болгох">
                                  <Ban className="h-3.5 w-3.5" />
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
              <Pagination page={page} totalPages={totalPages} basePath="/admin/payments" params={{ status: status || undefined }} />
            </div>
          </SectionCard>
        </div>

        <SectionCard title="Сүүлийн төлбөрүүд" description="Хамгийн сүүлд бүртгэгдсэн 12 төлбөр" bodyClassName="p-0 sm:p-0">
          {paidRows.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Төлбөр бүртгэгдээгүй байна.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {paidRows.map((p) => (
                <li key={p.id} className="px-5 py-3 sm:px-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-800">{fullName(p.studentLast, p.studentFirst)}</p>
                      <p className="truncate text-[11.5px] text-slate-500">{p.invoiceTitle}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{formatDateShort(p.paidAt)} · {PAYMENT_METHOD_LABELS[p.method]}{p.reference ? ` · ${p.reference}` : ""}</p>
                    </div>
                    <span className="shrink-0 text-[13px] font-bold tabular-nums text-emerald-700">+{formatMnt(p.amount)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-slate-100 px-5 py-3 text-[11.5px] leading-relaxed text-slate-400 sm:px-6">
            <ReceiptText className="mr-1 inline h-3.5 w-3.5" /> Төлбөр бүртгэгдэхэд сурагчид мэдэгдэл очиж, аудит бүртгэлд үлдэнэ.
          </div>
        </SectionCard>
      </div>
    </>
  );
}
