import Link from "next/link";
import { and, asc, desc, eq, gt, inArray, isNull, lte, or } from "drizzle-orm";
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  ClipboardList,
  Clock,
  Home,
  Megaphone,
  Pin,
  TrendingUp,
} from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireStudentPage } from "@/lib/auth/session";
import { getStudentClassIds, getStudentClasses } from "@/lib/student-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { StatCard, SectionCard, MiniBar } from "@/components/portal/ui";
import { DonutChart, TrendAreaChart } from "@/components/portal/charts";
import { Badge } from "@/components/ui/badge";
import { ASSESSMENT_TYPE_LABELS, ATTENDANCE_LABELS, SUBMISSION_STATUS_LABELS, WEEKDAYS } from "@/lib/constants";
import { addDaysISO, formatDate, formatDateTime, formatPercent, gradeBand, isoWeekday, todayISO } from "@/lib/format";
import { cn, fullName } from "@/lib/utils";

export const metadata = { title: "Сурагчийн хянах самбар" };

function announcementVisible(
  a: { audienceType: string; targetRole: string | null; classId: string | null; courseId: string | null },
  classIds: string[],
  courseIds: string[],
) {
  if (a.audienceType === "ALL") return true;
  if (a.audienceType === "ROLE") return a.targetRole === "STUDENT";
  if (a.audienceType === "CLASS") return Boolean(a.classId && classIds.includes(a.classId));
  if (a.audienceType === "COURSE") return Boolean(a.courseId && courseIds.includes(a.courseId));
  return false;
}

export default async function StudentDashboardPage() {
  const { user, student } = await requireStudentPage();
  const db = await getDb();
  const classIds = await getStudentClassIds(student.id);
  const classes = await getStudentClasses(student.id);
  const courseIds = [...new Set(classes.map((c) => c.courseId))];
  const today = todayISO();
  const now = new Date();
  const days30 = addDaysISO(today, -29);
  const days14 = addDaysISO(today, -13);

  const [attRows, gradeRows, assignmentRows, scheduleRows, announcementCandidates] = await Promise.all([
    db
      .select({ date: s.attendanceSessions.date, status: s.attendance.status, className: s.classes.name })
      .from(s.attendance)
      .innerJoin(s.attendanceSessions, eq(s.attendance.sessionId, s.attendanceSessions.id))
      .innerJoin(s.classes, eq(s.attendanceSessions.classId, s.classes.id))
      .where(eq(s.attendance.studentId, student.id))
      .orderBy(desc(s.attendanceSessions.date))
      .limit(400),
    db
      .select({
        id: s.grades.id,
        classId: s.grades.classId,
        title: s.grades.assessmentTitle,
        type: s.grades.assessmentType,
        score: s.grades.score,
        maxScore: s.grades.maxScore,
        assessedAt: s.grades.assessedAt,
        className: s.classes.name,
      })
      .from(s.grades)
      .innerJoin(s.classes, eq(s.grades.classId, s.classes.id))
      .where(eq(s.grades.studentId, student.id))
      .orderBy(desc(s.grades.assessedAt), desc(s.grades.createdAt))
      .limit(12),
    classIds.length
      ? db
          .select({
            id: s.assignments.id,
            title: s.assignments.title,
            category: s.assignments.category,
            dueAt: s.assignments.dueAt,
            maxScore: s.assignments.maxScore,
            allowLate: s.assignments.allowLate,
            submissionId: s.submissions.id,
            submissionStatus: s.submissions.status,
            score: s.submissions.score,
            feedback: s.submissions.feedback,
          })
          .from(s.assignments)
          .innerJoin(s.assignmentClasses, eq(s.assignmentClasses.assignmentId, s.assignments.id))
          .leftJoin(
            s.submissions,
            and(eq(s.submissions.assignmentId, s.assignments.id), eq(s.submissions.studentId, student.id)),
          )
          .where(and(inArray(s.assignmentClasses.classId, classIds), eq(s.assignments.status, "PUBLISHED")))
          .orderBy(asc(s.assignments.dueAt))
      : Promise.resolve([]),
    classIds.length
      ? db
          .select({ id: s.schedules.id, classId: s.schedules.classId, dayOfWeek: s.schedules.dayOfWeek, startTime: s.schedules.startTime, endTime: s.schedules.endTime, room: s.schedules.room, className: s.classes.name })
          .from(s.schedules)
          .innerJoin(s.classes, eq(s.schedules.classId, s.classes.id))
          .where(inArray(s.schedules.classId, classIds))
      : Promise.resolve([]),
    db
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
      })
      .from(s.announcements)
      .where(
        and(
          lte(s.announcements.publishedAt, now),
          or(isNull(s.announcements.expiresAt), gt(s.announcements.expiresAt, now)),
        ),
      )
      .orderBy(desc(s.announcements.isPinned), desc(s.announcements.publishedAt))
      .limit(30),
  ]);

  // De-duplicate assignments targeted at multiple of my classes
  const uniqueAssignments = [...new Map(assignmentRows.map((a) => [a.id, a])).values()];
  const upcoming = uniqueAssignments.filter((a) => new Date(a.dueAt).getTime() >= now.getTime());
  const pending = uniqueAssignments.filter((a) => !a.submissionId || a.submissionStatus !== "REVIEWED");
  const overdue = pending.filter((a) => new Date(a.dueAt).getTime() < now.getTime());

  const attIn30 = attRows.filter((r) => r.date >= days30);
  const attOk = attRows.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
  const attRate = attRows.length ? (attOk / attRows.length) * 100 : 0;
  const gradeAvg = gradeRows.length
    ? gradeRows.reduce((sum, g) => sum + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0), 0) / gradeRows.length
    : 0;
  const band = gradeBand(gradeAvg);

  const attTrend = Array.from({ length: 14 }, (_, i) => {
    const date = addDaysISO(days14, i);
    const rows = attRows.filter((r) => r.date === date);
    const ok = rows.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
    return { date: date.slice(5), "Ирц (%)": rows.length ? Math.round((ok / rows.length) * 100) : 0 };
  });
  const attDist = (["PRESENT", "LATE", "ABSENT", "EXCUSED"] as const)
    .map((k) => ({
      name: ATTENDANCE_LABELS[k],
      value: attRows.filter((r) => r.status === k).length,
      color: k === "PRESENT" ? "#059669" : k === "LATE" ? "#f59e0b" : k === "ABSENT" ? "#e11d48" : "#0284c7",
    }))
    .filter((d) => d.value > 0);

  const todayWd = isoWeekday(today);
  const todaySchedule = scheduleRows.filter((x) => x.dayOfWeek === todayWd).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const announcements = announcementCandidates.filter((a) => announcementVisible(a, classIds, courseIds)).slice(0, 4);

  return (
    <>
      <PageHeading
        icon={Home}
        title={`Сайн байна уу, ${user.firstName}`}
        description={`Өнөөдөр ${formatDate(today)}. Таны хичээл, даалгавар, дүн, ирцийн тойм мэдээлэл.`}
        actions={
          <>
            <Link href="/student/homework" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-dark px-3.5 text-[13px] font-semibold text-white hover:bg-brand-deeper">
              <ClipboardList className="h-3.5 w-3.5" /> Даалгавар харах
            </Link>
            <Link href="/student/schedule" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-900/15 bg-white px-3.5 text-[13px] font-semibold text-brand-deeper hover:bg-emerald-50/60">
              <CalendarDays className="h-3.5 w-3.5" /> Хуваарь
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Миний хичээл" value={classes.length} hint={`Идэвхтэй: ${classes.filter((c) => c.status === "ACTIVE").length}`} icon={BookOpen} tone="emerald" href="/student/my-classes" />
        <StatCard label="Ирцийн хувь" value={formatPercent(attRate)} hint={`${attOk}/${attRows.length} хичээл`} icon={CalendarCheck2} tone="sky" href="/student/attendance" />
        <StatCard label="Дундаж амжилт" value={formatPercent(gradeAvg, 1)} hint={gradeRows.length ? `${band.label} · ${gradeRows.length} сүүлийн үнэлгээ` : "Үнэлгээ байхгүй"} icon={Award} tone="amber" href="/student/grades" />
        <StatCard label="Хүлээгдэж буй даалгавар" value={pending.length} hint={overdue.length ? `${overdue.length} хугацаа хэтэрсэн` : "Бүгд цагтаа"} icon={ClipboardList} tone={overdue.length ? "rose" : "lime"} href="/student/homework" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <SectionCard title="Ирцийн чиг хандлага" description="Сүүлийн 14 хоног" className="xl:col-span-2">
          {attRows.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">Ирцийн бүртгэл байхгүй байна.</p>
          ) : (
            <TrendAreaChart data={attTrend} xKey="date" series={[{ key: "Ирц (%)", name: "Ирц (%)", color: "#059669" }]} height={250} />
          )}
        </SectionCard>
        <SectionCard title="Ирцийн бүтэц" description="Бүх хугацааны">
          {attDist.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">Мэдээлэл байхгүй.</p>
          ) : (
            <>
              <DonutChart data={attDist} height={200} centerValue={formatPercent(attRate)} centerLabel="ирцийн хувь" />
              <div className="mt-2 flex flex-wrap gap-2">
                {(["PRESENT", "LATE", "ABSENT", "EXCUSED"] as const).map((k) => (
                  <span key={k} className="rounded-full bg-slate-50 px-2.5 py-1 text-[11.5px] font-medium text-slate-600">
                    {ATTENDANCE_LABELS[k]}: {attRows.filter((r) => r.status === k).length}
                  </span>
                ))}
              </div>
            </>
          )}
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <SectionCard title="Өнөөдрийн хичээл" description={`${WEEKDAYS.find((w) => w.value === todayWd)?.label} гараг`} bodyClassName="p-5 pt-3 sm:p-6 sm:pt-3">
          {todaySchedule.length === 0 ? (
            <p className="py-5 text-center text-sm text-slate-500">Өнөөдөр хичээл байхгүй байна. Амраарай!</p>
          ) : (
            <ul className="space-y-1">
              {todaySchedule.map((t) => (
                <li key={t.id} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-slate-50">
                  <span className="flex h-11 w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-deeper text-[11px] font-bold leading-tight text-brand-lime">
                    {t.startTime}<span className="text-[9.5px] font-medium text-emerald-100/60">{t.endTime}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-slate-800">{t.className}</p>
                    <p className="truncate text-[11.5px] text-slate-400">{t.room ? `${t.room} танхим` : "Танхим заагаагүй"}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Ойртож буй даалгаврууд"
          description="Хугацаа нь ойртсон эхний 5"
          action={<Link href="/student/homework" className="text-[12.5px] font-semibold text-emerald-700 hover:underline">Бүгд</Link>}
          className="xl:col-span-2"
          bodyClassName="p-0 sm:p-0"
        >
          {upcoming.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-slate-500">Ойртож буй даалгавар байхгүй байна.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcoming.slice(0, 5).map((a) => {
                const days = Math.ceil((new Date(a.dueAt).getTime() - Date.now()) / 86400000);
                const submitted = Boolean(a.submissionId);
                return (
                  <li key={a.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-800">{a.title}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-[11.5px] text-slate-400">
                        <Clock className="h-3 w-3" /> {formatDateTime(a.dueAt)}
                        <span className={cn("font-semibold", days <= 1 ? "text-rose-500" : days <= 3 ? "text-amber-600" : "text-slate-400")}>
                          · {days <= 0 ? "өнөөдөр" : `${days} хоногийн дараа`}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {submitted ? (
                        <Badge variant="success">{SUBMISSION_STATUS_LABELS[a.submissionStatus ?? "SUBMITTED"]}</Badge>
                      ) : (
                        <Badge variant="warning">Илгээгээгүй</Badge>
                      )}
                      <Link href="/student/homework" className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11.5px] font-semibold text-emerald-700 hover:bg-emerald-100">
                        {submitted ? "Харах" : "Илгээх"}
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <SectionCard
          title="Сүүлийн дүнгүүд"
          action={<Link href="/student/grades" className="text-[12.5px] font-semibold text-emerald-700 hover:underline">Бүгд</Link>}
          bodyClassName="p-0 sm:p-0"
        >
          {gradeRows.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-slate-500">Одоогоор үнэлгээ байхгүй байна.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {gradeRows.slice(0, 5).map((g) => {
                const pct = g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0;
                const b = gradeBand(pct);
                return (
                  <li key={g.id} className="flex items-center justify-between gap-3 px-5 py-3 sm:px-6">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-800">{g.title}</p>
                      <p className="mt-0.5 text-[11.5px] text-slate-400">{g.className} · {ASSESSMENT_TYPE_LABELS[g.type]} · {formatDate(g.assessedAt, { short: true })}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[13px] font-bold tabular-nums text-slate-800">{g.score}<span className="text-[11px] font-medium text-slate-400"> / {g.maxScore}</span></p>
                      <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${b.tone}`}>{formatPercent(pct, 0)} · {b.label}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Зарлалууд"
          action={<Link href="/student/announcements" className="text-[12.5px] font-semibold text-emerald-700 hover:underline">Бүгд</Link>}
          bodyClassName="p-0 sm:p-0"
        >
          {announcements.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-slate-500">Зарлал байхгүй байна.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {announcements.map((a) => (
                <li key={a.id} className="px-5 py-3 sm:px-6">
                  <div className="flex items-center gap-2">
                    {a.isPinned && <Pin className="h-3.5 w-3.5 shrink-0 text-amber-500" />}
                    <p className="truncate text-[13px] font-semibold text-slate-800">{a.title}</p>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-slate-500">{a.body}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{a.publishedAt ? formatDateTime(a.publishedAt) : ""}</p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/student/homework", label: "Даалгавар", icon: ClipboardList },
          { href: "/student/grades", label: "Дүн", icon: Award },
          { href: "/student/attendance", label: "Ирц", icon: CalendarCheck2 },
          { href: "/student/announcements", label: "Зарлал", icon: Megaphone },
        ].map((q) => (
          <Link key={q.href} href={q.href} className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-[13px] font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-800">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><q.icon className="h-4 w-4" /></span>
            <span className="flex-1">{q.label}</span>
            <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:text-emerald-600" />
          </Link>
        ))}
      </div>
      <p className="sr-only">{fullName(user.lastName, user.firstName)} · {student.studentCode} · <TrendingUp className="inline h-3 w-3" /> {attIn30.length}</p>
    </>
  );
}
