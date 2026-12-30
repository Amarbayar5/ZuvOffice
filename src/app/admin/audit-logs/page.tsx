import Link from "next/link";
import { and, count, desc, eq, ilike, sql, type SQL } from "drizzle-orm";
import { Activity, Filter, Search, ShieldCheck } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard, Pagination } from "@/components/portal/ui";
import { Input, Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Аудитын бүртгэл" };

type SP = Promise<{ q?: string; role?: string; entity?: string; page?: string }>;
const PAGE_SIZE = 20;
const ROLE_LABELS: Record<string, string> = { ADMIN: "Администратор", TEACHER: "Багш", STUDENT: "Сурагч", SYSTEM: "Систем" };

export default async function AdminAuditLogsPage({ searchParams }: { searchParams: SP }) {
  await requireRolePage("ADMIN");
  const params = await searchParams;
  const db = await getDb();
  const q = (params.q ?? "").trim().slice(0, 80);
  const role = (params.role ?? "").toUpperCase();
  const entity = (params.entity ?? "").trim().slice(0, 50);
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const conds: SQL[] = [];
  if (q) conds.push(ilike(s.auditLogs.action, `%${q.replace(/[%_\\]/g, "\\$&")}%`));
  if (["ADMIN", "TEACHER", "STUDENT", "SYSTEM"].includes(role)) conds.push(eq(s.auditLogs.actorRole, role));
  if (entity) conds.push(eq(s.auditLogs.entityType, entity));
  const where = conds.length ? and(...conds) : undefined;

  const [rows, totalRow, entities, roleRows] = await Promise.all([
    db
      .select({
        id: s.auditLogs.id,
        actorRole: s.auditLogs.actorRole,
        action: s.auditLogs.action,
        entityType: s.auditLogs.entityType,
        entityId: s.auditLogs.entityId,
        metadata: s.auditLogs.metadata,
        ipAddress: s.auditLogs.ipAddress,
        createdAt: s.auditLogs.createdAt,
        actorLast: s.users.lastName,
        actorFirst: s.users.firstName,
        actorEmail: s.users.email,
      })
      .from(s.auditLogs)
      .leftJoin(s.users, eq(s.auditLogs.actorId, s.users.id))
      .where(where)
      .orderBy(desc(s.auditLogs.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ v: count() }).from(s.auditLogs).where(where),
    db.selectDistinct({ entityType: s.auditLogs.entityType }).from(s.auditLogs).orderBy(s.auditLogs.entityType),
    db.select({ role: s.auditLogs.actorRole, v: count() }).from(s.auditLogs).groupBy(s.auditLogs.actorRole),
  ]);

  const total = Number(totalRow[0]?.v ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeading
        icon={ShieldCheck}
        title="Аудитын бүртгэл"
        description="Системд хийгдсэн чухал үйлдлүүд: нэвтрэлт, дүн/ирцийн засвар, төлбөр, эрх өөрчлөлт, экспорт. Бүртгэлийг устгах, засах боломжгүй."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Нийт бүртгэл" value={total} icon={Activity} tone="emerald" />
        {["ADMIN", "TEACHER", "STUDENT"].map((r) => (
          <StatCard key={r} label={`${ROLE_LABELS[r]} үйлдэл`} value={Number(roleRows.find((x) => x.role === r)?.v ?? 0)} icon={ShieldCheck} tone={r === "ADMIN" ? "sky" : r === "TEACHER" ? "lime" : "amber"} href={`/admin/audit-logs?role=${r}`} />
        ))}
      </div>

      <div className="mt-5">
        <SectionCard title={`Бүртгэлүүд (${total})`} bodyClassName="p-0 sm:p-0">
          <form method="get" className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center sm:px-6">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input name="q" defaultValue={q} placeholder="Үйлдлийн кодоор хайх (жишээ: grade, attendance, login)..." className="pl-9" />
            </div>
            <Select name="role" defaultValue={role} className="lg:w-44">
              <option value="">Бүх эрх</option>
              <option value="ADMIN">Администратор</option>
              <option value="TEACHER">Багш</option>
              <option value="STUDENT">Сурагч</option>
              <option value="SYSTEM">Систем</option>
            </Select>
            <Select name="entity" defaultValue={entity} className="lg:w-48">
              <option value="">Бүх төрөл</option>
              {entities.map((e) => <option key={e.entityType} value={e.entityType}>{e.entityType}</option>)}
            </Select>
            <Button type="submit" size="sm" className="h-10"><Filter className="h-3.5 w-3.5" /> Шүүх</Button>
            {(q || role || entity) && (
              <Link href="/admin/audit-logs" className="inline-flex h-10 items-center justify-center rounded-lg px-3 text-[12.5px] font-semibold text-slate-500 hover:bg-slate-100">Цэвэрлэх</Link>
            )}
          </form>

          {rows.length === 0 ? (
            <p className="px-6 py-14 text-center text-sm text-slate-500">Бүртгэл олдсонгүй.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Хугацаа</th>
                    <th>Гүйцэтгэгч</th>
                    <th>Үйлдэл</th>
                    <th>Объект</th>
                    <th>Дэлгэрэнгүй</th>
                    <th>IP</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap text-[12px] text-slate-500">{formatDateTime(r.createdAt)}</td>
                      <td>
                        <p className="text-[12.5px] font-semibold text-slate-700">{r.actorLast ? fullName(r.actorLast, r.actorFirst) : "Систем"}</p>
                        <p className="text-[11px] text-slate-400">{r.actorEmail ?? "—"}</p>
                      </td>
                      <td>
                        <Badge variant={r.actorRole === "ADMIN" ? "info" : r.actorRole === "TEACHER" ? "success" : r.actorRole === "STUDENT" ? "warning" : "neutral"}>
                          {ROLE_LABELS[r.actorRole] ?? r.actorRole}
                        </Badge>
                        <p className="mt-1"><code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11.5px] font-semibold text-slate-700">{r.action}</code></p>
                      </td>
                      <td className="text-[12px] text-slate-600">
                        <span className="font-medium">{r.entityType}</span>
                        {r.entityId && <span className="block max-w-[120px] truncate font-mono text-[10.5px] text-slate-400" title={r.entityId}>{r.entityId}</span>}
                      </td>
                      <td className="max-w-[280px]">
                        {r.metadata && Object.keys(r.metadata).length > 0 ? (
                          <code className="block max-h-20 overflow-y-auto whitespace-pre-wrap break-all rounded-lg bg-slate-50 px-2 py-1.5 text-[10.5px] leading-relaxed text-slate-500">
                            {JSON.stringify(r.metadata)}
                          </code>
                        ) : (
                          <span className="text-[11.5px] text-slate-300">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap font-mono text-[11px] text-slate-400">{r.ipAddress ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="px-5 pb-4 sm:px-6">
            <Pagination page={page} totalPages={totalPages} basePath="/admin/audit-logs" params={{ q: q || undefined, role: role || undefined, entity: entity || undefined }} />
          </div>
        </SectionCard>
      </div>
      <p className="mt-4 text-[12px] text-slate-400">
        Дүн, ирцийн засварын дэлгэрэнгүй түүхийг <code className="rounded bg-slate-100 px-1">grade_history</code> болон <code className="rounded bg-slate-100 px-1">attendance_history</code> хүснэгтэд тусад нь хадгална.
      </p>
    </>
  );
}
