import { desc, eq, and, gt, isNull, lte, or } from "drizzle-orm";
import { Bell, Megaphone, Pin } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireStudentPage } from "@/lib/auth/session";
import { getStudentClassIds, getStudentClasses } from "@/lib/student-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, formatRelative } from "@/lib/format";

export const metadata = { title: "Зарлал" };

export default async function StudentAnnouncementsPage() {
  const { student } = await requireStudentPage();
  const db = await getDb();
  const classIds = await getStudentClassIds(student.id);
  const classes = await getStudentClasses(student.id);
  const courseIds = [...new Set(classes.map((c) => c.courseId))];
  const now = new Date();

  const rows = await db
    .select({
      id: s.announcements.id,
      title: s.announcements.title,
      body: s.announcements.body,
      audienceType: s.announcements.audienceType,
      targetRole: s.announcements.targetRole,
      classId: s.announcements.classId,
      courseId: s.announcements.courseId,
      isPinned: s.announcements.isPinned,
      publishedAt: s.announcements.publishedAt,
      expiresAt: s.announcements.expiresAt,
      className: s.classes.name,
      courseTitle: s.courses.title,
      authorLast: s.users.lastName,
      authorFirst: s.users.firstName,
    })
    .from(s.announcements)
    .leftJoin(s.classes, eq(s.announcements.classId, s.classes.id))
    .leftJoin(s.courses, eq(s.announcements.courseId, s.courses.id))
    .leftJoin(s.users, eq(s.announcements.authorId, s.users.id))
    .where(
      and(
        lte(s.announcements.publishedAt, now),
        or(isNull(s.announcements.expiresAt), gt(s.announcements.expiresAt, now)),
      ),
    )
    .orderBy(desc(s.announcements.isPinned), desc(s.announcements.publishedAt))
    .limit(100);

  const visible = rows.filter((a) => {
    if (a.audienceType === "ALL") return true;
    if (a.audienceType === "ROLE") return a.targetRole === "STUDENT";
    if (a.audienceType === "CLASS") return Boolean(a.classId && classIds.includes(a.classId));
    if (a.audienceType === "COURSE") return Boolean(a.courseId && courseIds.includes(a.courseId));
    return false;
  });

  const pinned = visible.filter((a) => a.isPinned).length;

  const audienceLabel = (a: (typeof visible)[number]) => {
    if (a.audienceType === "ALL") return "Бүх хэрэглэгч";
    if (a.audienceType === "ROLE") return "Сурагчид";
    if (a.audienceType === "CLASS") return a.className ?? "Анги";
    if (a.audienceType === "COURSE") return a.courseTitle ?? "Сургалт";
    return "";
  };

  return (
    <>
      <PageHeading
        icon={Megaphone}
        title="Зарлал"
        description="ЗӨВ ОФФИС-ийн ерөнхий зарлал, танай бүлэг, сургалтад хамаарах мэдээлэл. Шинэ зарлал ирэхэд мэдэгдэл очно."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Нийт зарлал" value={visible.length} icon={Bell} tone="emerald" />
        <StatCard label="Бэхэлсэн" value={pinned} icon={Pin} tone="amber" />
        <StatCard label="Миний бүлэг" value={classes.length} icon={Megaphone} tone="sky" />
      </div>

      <div className="mt-5">
        <SectionCard title={`Танд хамаарах зарлалууд (${visible.length})`} bodyClassName="p-0 sm:p-0">
          {visible.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Megaphone className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-3 text-sm text-slate-500">Одоогоор зарлал байхгүй байна.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {visible.map((a) => (
                <li key={a.id} className={`px-5 py-5 sm:px-6 ${a.isPinned ? "bg-amber-50/30" : ""}`}>
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                    {a.isPinned && <Badge variant="warning"><Pin className="h-3 w-3" /> Бэхэлсэн</Badge>}
                    <Badge variant="outline">{audienceLabel(a)}</Badge>
                    <span className="text-[11.5px] text-slate-400">
                      {a.publishedAt ? `${formatDateTime(a.publishedAt)} · ${formatRelative(a.publishedAt)}` : ""}
                    </span>
                  </div>
                  <h2 className="font-display text-[17px] font-bold text-brand-deeper">{a.title}</h2>
                  <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-600">{a.body}</p>
                  <p className="mt-2.5 text-[11.5px] text-slate-400">
                    Нийтэлсэн: {a.authorLast ? `${a.authorLast} ${a.authorFirst ?? ""}` : "ЗӨВ ОФФИС"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </>
  );
}
