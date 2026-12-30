import Link from "next/link";
import { and, count, desc, eq, inArray, type SQL } from "drizzle-orm";
import { CheckCheck, ClipboardList, Clock, Mail, MessageSquare, Phone, UserCheck } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard, Pagination } from "@/components/portal/ui";
import { ModalForm, InlineAction } from "@/components/portal/action-form";
import { Field, Select, Textarea } from "@/components/ui/form";
import { markContactHandledAction, updateApplicationAction } from "@/app/actions/admin-content";
import { APPLICATION_STATUS_COLORS, APPLICATION_STATUS_LABELS } from "@/lib/constants";
import { formatDate, formatDateTime, formatRelative } from "@/lib/format";

export const metadata = { title: "Бүртгэлийн хүсэлт" };

type SP = Promise<{ status?: string; page?: string }>;
const PAGE_SIZE = 12;

export default async function AdminApplicationsPage({ searchParams }: { searchParams: SP }) {
  await requireRolePage("ADMIN");
  const params = await searchParams;
  const db = await getDb();
  const status = (params.status ?? "").toUpperCase();
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const allowed = ["NEW", "PENDING", "CONTACTED", "APPROVED", "REJECTED"];
  const statusCond: SQL[] = [];
  if (allowed.includes(status)) statusCond.push(eq(s.applications.status, status as "NEW"));

  const [rows, totalRow, statusRows, messages] = await Promise.all([
    db
      .select({
        id: s.applications.id,
        code: s.applications.applicationCode,
        fullName: s.applications.studentFullName,
        dob: s.applications.dateOfBirth,
        grade: s.applications.grade,
        guardianName: s.applications.guardianName,
        guardianPhone: s.applications.guardianPhone,
        email: s.applications.email,
        message: s.applications.message,
        status: s.applications.status,
        createdAt: s.applications.createdAt,
        courseTitle: s.courses.title,
      })
      .from(s.applications)
      .leftJoin(s.courses, eq(s.applications.courseId, s.courses.id))
      .where(statusCond.length ? and(...statusCond) : undefined)
      .orderBy(desc(s.applications.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ v: count() }).from(s.applications).where(statusCond.length ? and(...statusCond) : undefined),
    db.select({ status: s.applications.status, v: count() }).from(s.applications).groupBy(s.applications.status),
    db.select().from(s.contactMessages).orderBy(desc(s.contactMessages.createdAt)).limit(30),
  ]);

  const total = Number(totalRow[0]?.v ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const counts = Object.fromEntries(statusRows.map((r) => [r.status, Number(r.v)])) as Record<string, number>;
  const newMessages = messages.filter((m) => m.status === "NEW").length;
  const baseParams: Record<string, string | undefined> = { status: status || undefined };

  const historyRows = rows.length
    ? await db
        .select({
          applicationId: s.applicationStatusHistory.applicationId,
          fromStatus: s.applicationStatusHistory.fromStatus,
          toStatus: s.applicationStatusHistory.toStatus,
          note: s.applicationStatusHistory.note,
          createdAt: s.applicationStatusHistory.createdAt,
        })
        .from(s.applicationStatusHistory)
        .where(inArray(s.applicationStatusHistory.applicationId, rows.map((r) => r.id)))
        .orderBy(desc(s.applicationStatusHistory.createdAt))
    : [];
  const historyMap = new Map<string, typeof historyRows>();
  for (const h of historyRows) {
    const arr = historyMap.get(h.applicationId) ?? [];
    arr.push(h);
    historyMap.set(h.applicationId, arr);
  }

  return (
    <>
      <PageHeading
        icon={ClipboardList}
        title="Бүртгэлийн хүсэлт ба мессеж"
        description="Нийтийн сайтаас ирсэн сурагчийн бүртгэлийн хүсэлт, холбоо барих мессежийг удирдана. Хүсэлтийн төлөв өөрчлөгдөх бүр түүхэнд хадгалагдана."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Шинэ хүсэлт" value={counts.NEW ?? 0} icon={ClipboardList} tone="emerald" href="/admin/applications?status=NEW" />
        <StatCard label="Хүлээгдэж буй" value={counts.PENDING ?? 0} icon={Clock} tone="amber" href="/admin/applications?status=PENDING" />
        <StatCard label="Холбогдсон" value={counts.CONTACTED ?? 0} icon={Phone} tone="sky" href="/admin/applications?status=CONTACTED" />
        <StatCard label="Батлагдсан" value={counts.APPROVED ?? 0} icon={UserCheck} tone="lime" href="/admin/applications?status=APPROVED" />
        <StatCard label="Шинэ мессеж" value={newMessages} icon={Mail} tone="rose" href="#messages" />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-1.5">
        <Link href="/admin/applications" className={`rounded-lg px-3 py-1.5 text-[12.5px] font-semibold ${!status ? "bg-brand-dark text-white" : "bg-white text-slate-600 hover:bg-slate-100"}`}>
          Бүгд ({Object.values(counts).reduce((a, b) => a + b, 0)})
        </Link>
        {allowed.map((st) => (
          <Link key={st} href={`/admin/applications?status=${st}`} className={`rounded-lg px-3 py-1.5 text-[12.5px] font-semibold ${status === st ? "bg-brand-dark text-white" : "bg-white text-slate-600 hover:bg-slate-100"}`}>
            {APPLICATION_STATUS_LABELS[st]} ({counts[st] ?? 0})
          </Link>
        ))}
      </div>

      <div className="mt-4">
        <SectionCard title={`Хүсэлтүүд (${total})`} bodyClassName="p-0 sm:p-0">
          {rows.length === 0 ? (
            <p className="px-6 py-14 text-center text-sm text-slate-500">Энэ шүүлтээр хүсэлт олдсонгүй.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {rows.map((a) => {
                const hist = historyMap.get(a.id) ?? [];
                return (
                  <article key={a.id} className="p-5 sm:p-6">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${APPLICATION_STATUS_COLORS[a.status]}`}>
                            {APPLICATION_STATUS_LABELS[a.status]}
                          </span>
                          <span className="font-mono text-[11.5px] text-slate-400">{a.code}</span>
                          <span className="text-[11.5px] text-slate-400">· {formatDateTime(a.createdAt)} ({formatRelative(a.createdAt)})</span>
                        </div>
                        <h3 className="font-display text-[17px] font-bold text-brand-deeper">{a.fullName}</h3>
                        <div className="mt-2 grid gap-x-6 gap-y-1.5 text-[12.5px] text-slate-600 sm:grid-cols-2 lg:grid-cols-3">
                          <p><span className="text-slate-400">Төрсөн:</span> {formatDate(a.dob, { year: false })}</p>
                          <p><span className="text-slate-400">Анги:</span> {a.grade}</p>
                          <p><span className="text-slate-400">Сургалт:</span> {a.courseTitle ?? "Ерөнхий зөвлөгөө"}</p>
                          <p><span className="text-slate-400">Асран хамгаалагч:</span> {a.guardianName}</p>
                          <p><span className="text-slate-400">Утас:</span> <a href={`tel:${a.guardianPhone}`} className="font-medium text-emerald-700 hover:underline">{a.guardianPhone}</a></p>
                          <p><span className="text-slate-400">Имэйл:</span> {a.email ?? "—"}</p>
                        </div>
                        {a.message && (
                          <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-slate-600">
                            <MessageSquare className="mr-1.5 inline h-3.5 w-3.5 text-slate-400" />{a.message}
                          </p>
                        )}
                        {hist.length > 0 && (
                          <details className="mt-2.5 text-[12px] text-slate-500">
                            <summary className="cursor-pointer font-semibold text-slate-500 hover:text-emerald-700">Төлөвийн түүх ({hist.length})</summary>
                            <ul className="mt-1.5 space-y-1 border-l-2 border-slate-200 pl-3">
                              {hist.map((h, i) => (
                                <li key={i}>
                                  <span className="text-slate-400">{formatDateTime(h.createdAt)}</span> —{" "}
                                  {h.fromStatus ? `${APPLICATION_STATUS_LABELS[h.fromStatus]} → ` : ""}
                                  <strong className="text-slate-700">{APPLICATION_STATUS_LABELS[h.toStatus]}</strong>
                                  {h.note ? ` · ${h.note}` : ""}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-wrap items-start gap-2">
                        <ModalForm
                          trigger="Төлөв өөрчлөх"
                          triggerVariant="primary"
                          triggerSize="sm"
                          title="Хүсэлтийн төлөв шинэчлэх"
                          description={`${a.fullName} · ${a.code}`}
                          action={updateApplicationAction}
                          submitLabel="Хадгалах"
                          size="md"
                        >
                          <input type="hidden" name="id" value={a.id} />
                          <Field label="Шинэ төлөв" required>
                            <Select name="status" required defaultValue={a.status === "NEW" ? "PENDING" : a.status}>
                              {allowed.map((st) => (
                                <option key={st} value={st}>{APPLICATION_STATUS_LABELS[st]}</option>
                              ))}
                            </Select>
                          </Field>
                          <Field label="Тэмдэглэл" hint="Юу хийсэн, ярилцсан мэдээллээ товч бичнэ үү.">
                            <Textarea name="note" maxLength={1000} rows={3} placeholder="Жишээ: 14:30-д утсаар ярьж, 17:00 цагийн бүлэгт санал болгосон." />
                          </Field>
                        </ModalForm>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <div className="px-5 pb-4 sm:px-6">
            <Pagination page={page} totalPages={totalPages} basePath="/admin/applications" params={baseParams} />
          </div>
        </SectionCard>
      </div>

      <div id="messages" className="mt-6 scroll-mt-24">
        <SectionCard
          title={`Холбоо барих мессежүүд (${messages.length})`}
          description={`Шинэ мессеж: ${newMessages}. Мессежийг шийдвэрлэсний дараа «Шийдвэрлэсэн» тэмдэглэнэ.`}
          bodyClassName="p-0 sm:p-0"
        >
          {messages.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Мессеж ирээгүй байна.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {messages.map((m) => (
                <article key={m.id} className={`p-5 sm:px-6 ${m.status === "HANDLED" ? "opacity-65" : ""}`}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-800">{m.fullName}</p>
                        {m.status === "NEW" ? (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700">Шинэ</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-bold text-slate-500"><CheckCheck className="h-3 w-3" /> Шийдвэрлэсэн</span>
                        )}
                        <span className="text-[11.5px] text-slate-400">{formatDateTime(m.createdAt)} ({formatRelative(m.createdAt)})</span>
                      </div>
                      <p className="text-[13px] font-semibold text-brand-deeper">{m.subject}</p>
                      <p className="mt-1.5 whitespace-pre-line text-[13px] leading-relaxed text-slate-600">{m.message}</p>
                      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-slate-500">
                        <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {m.phone}</span>
                        {m.email && <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> {m.email}</span>}
                      </p>
                    </div>
                    {m.status === "NEW" && (
                      <InlineAction
                        action={markContactHandledAction}
                        fields={{ id: m.id }}
                        variant="secondary"
                        size="sm"
                        confirm={`«${m.fullName}»-ийн мессежийг шийдвэрлэсэн гэж тэмдэглэх үү?`}
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Шийдвэрлэсэн
                      </InlineAction>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </>
  );
}
