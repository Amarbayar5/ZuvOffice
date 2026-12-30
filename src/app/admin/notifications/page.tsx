import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { Bell, BellRing, CheckCheck, ExternalLink, Trash2 } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/action-form";
import { Button } from "@/components/ui/button";
import {
  deleteAllReadNotificationsAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/actions/admin-content";
import { formatDateTime, formatRelative } from "@/lib/format";

export const metadata = { title: "Мэдэгдэл" };

const TYPE_LABELS: Record<string, string> = {
  ASSIGNMENT: "Даалгавар",
  DEADLINE: "Хугацаа",
  GRADE: "Дүн",
  ATTENDANCE: "Ирц",
  FEEDBACK: "Үнэлгээ",
  ANNOUNCEMENT: "Зарлал",
  SCHEDULE: "Хуваарь",
  APPLICATION: "Хүсэлт",
  PAYMENT: "Төлбөр",
  SYSTEM: "Систем",
};

const TYPE_TONE: Record<string, string> = {
  ASSIGNMENT: "bg-sky-50 text-sky-700 border-sky-200",
  GRADE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ATTENDANCE: "bg-amber-50 text-amber-700 border-amber-200",
  PAYMENT: "bg-violet-50 text-violet-700 border-violet-200",
  SECURITY: "bg-rose-50 text-rose-700 border-rose-200",
  SYSTEM: "bg-slate-50 text-slate-600 border-slate-200",
};

export default async function AdminNotificationsPage() {
  const user = await requireRolePage("ADMIN");
  const db = await getDb();
  const [items] = await Promise.all([
    db
      .select()
      .from(s.notifications)
      .where(eq(s.notifications.userId, user.userId))
      .orderBy(desc(s.notifications.createdAt))
      .limit(100),
  ]);
  const unread = items.filter((n) => !n.isRead).length;
  const read = items.length - unread;

  return (
    <>
      <PageHeading
        icon={Bell}
        title="Мэдэгдэл"
        description="Танд ирсэн системийн мэдэгдлүүд. Уншсан гэж тэмдэглэх, цэвэрлэх боломжтой."
        actions={
          <>
            {unread > 0 && (
              <form action={markAllNotificationsReadAction}>
                <Button type="submit" size="sm" variant="outline"><CheckCheck className="h-3.5 w-3.5" /> Бүгдийг уншсан</Button>
              </form>
            )}
            {read > 0 && (
              <form action={deleteAllReadNotificationsAction}>
                <Button type="submit" size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /> Уншсаныг устгах</Button>
              </form>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Уншаагүй" value={unread} icon={BellRing} tone={unread > 0 ? "rose" : "emerald"} />
        <StatCard label="Нийт мэдэгдэл" value={items.length} icon={Bell} tone="sky" />
        <StatCard label="Уншсан" value={read} icon={CheckCheck} tone="emerald" />
      </div>

      <div className="mt-5">
        <SectionCard title={`Мэдэгдлүүд (${items.length})`} bodyClassName="p-0 sm:p-0">
          {items.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Bell className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-3 text-sm text-slate-500">Танд одоогоор мэдэгдэл ирээгүй байна.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.map((n) => (
                <li key={n.id} className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:px-6 ${n.isRead ? "opacity-70" : "bg-emerald-50/30"}`}>
                  <span className={`mt-0.5 inline-flex w-fit shrink-0 items-center rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${TYPE_TONE[n.type] ?? TYPE_TONE.SYSTEM}`}>
                    {TYPE_LABELS[n.type] ?? n.type}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {!n.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />}
                      <p className={`text-[13.5px] ${n.isRead ? "font-medium text-slate-600" : "font-bold text-slate-800"}`}>{n.title}</p>
                    </div>
                    <p className="mt-1 whitespace-pre-line text-[12.5px] leading-relaxed text-slate-500">{n.body}</p>
                    <p className="mt-1.5 text-[11px] text-slate-400">{formatDateTime(n.createdAt)} · {formatRelative(n.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1">
                    {n.link && (
                      <Link href={n.link} className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">
                        <ExternalLink className="h-3.5 w-3.5" /> Нээх
                      </Link>
                    )}
                    {!n.isRead && (
                      <InlineAction action={markNotificationReadAction} fields={{ id: n.id }} variant="ghost" size="xs" title="Уншсан гэж тэмдэглэх">
                        <CheckCheck className="h-3.5 w-3.5" /> Уншсан
                      </InlineAction>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </>
  );
}
