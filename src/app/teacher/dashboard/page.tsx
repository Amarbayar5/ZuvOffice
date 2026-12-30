import Link from "next/link";
import { and, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import {
  ArrowRight,
  Award,
  CalendarCheck2,
  CalendarDays,
  ClipboardList,
  Clock,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Users,
} from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireTeacherPage } from "@/lib/auth/session";
import { getTeacherClassIds } from "@/lib/teacher-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { StatCard, SectionCard, MiniBar } from "@/components/portal/ui";
import { DonutChart, TrendAreaChart } from "@/components/portal/charts";
import { Badge } from "@/components/ui/badge";
import { ATTENDANCE_LABELS, WEEKDAYS } from "@/lib/constants";
import { addDaysISO, formatDate, formatDateTime, formatPercent, isoWeekday, todayISO } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Багшийн хянах самбар" };

export default async function TeacherDashboardPage() {
  const { user, teacher } = await requireTeacherPage();
  const db = await getDb();
  const classIds = await getTeacherClassIds(teacher.id);
  const today = todayISO();
  const days30 = addDaysISO(today, -29);
  const days14 = addDaysISO(today, -13);

  const [classes, memberRows, attRows, gradeRows, subRows, scheduleRows, announcementRows] = await Promise.all([
    classIds.length
      ? db.select({ id: s.classes.id, name: s.classes.name, code: s.classes.code, capacity: s.classes.capacity, status: s.classes.status, room: s.classes.room, courseTitle: s.courses.title }).from(s.classes).innerJoin(s.courses, eq(s.classes.courseId, s.courses.id)).where(inArray(s.classes.id, classIds))
      : Promise.resolve([]),
    classIds.length
      ? db.select({ classId: s.classStudents.classId, v: count() }).from(s.classStudents).where(and(inArray(s.classStudents.classId, classIds), eq(s.classStudents.status, "ACTIVE"))).groupBy(s.classStudents.classId)
      : Promise.resolve([]),
    classIds.length
      ? db
          .select({ date: s.attendanceSessions.date, status: s.attendance.status, classId: s.attendanceSessions.classId })
          .from(s.attendance)
          .innerJoin(s.attendanceSessions, eq(s.attendance.sessionId, s.attendanceSessions.id))
          .where(and(inArray(s.attendanceSessions.classId, classIds), gte(s.attendanceSessions.date, days30)))
      : Promise.resolve([]),
    classIds.length
      ? db.select({ classId: s.grades.classId, score: s.grades.score, maxScore: s.grades.maxScore }).from(s.grades).where(inArray(s.grades.classId, classIds))
      : Promise.resolve([]),
    classIds.length
      ? db
          .select({
            id: s.submissions.id,
            status: s.submissions.status,
            submittedAt: s.submissions.submittedAt,
            assignmentTitle: s.assignments.title,
            studentLast: s.users.lastName,
            studentFirst: s.users.firstName,
          })
          .from(s.submissions)
          .innerJoin(s.assignments, eq(s.submissions.assignmentId, s.assignments.id))
          .innerJoin(s.students, eq(s.submissions.studentId, s.students.id))
          .innerJoin(s.users, eq(s.students.userId, s.users.id))
          .where(inArray(s.assignments.id, db.select({ id: s.assignmentClasses.assignmentId }).from(s.assignmentClasses).where(inArray(s.assignmentClasses.classId, classIds))))
          .orderBy(desc(s.submissions.submittedAt))
          .limit(6)
      : Promise.resolve([]),
    classIds.length
      ? db
          .select({ id: s.schedules.id, classId: s.schedules.classId, dayOfWeek: s.schedules.dayOfWeek, startTime: s.schedules.startTime, endTime: s.schedules.endTime, room: s.schedules.room, className: s.classes.name })
          .from(s.schedules)
          .innerJoin(s.classes, eq(s.schedules.classId, s.classes.id))
          .where(inArray(s.schedules.classId, classIds))
      : Promise.resolve([]),
    classIds.length
      ? db
          .select({ id: s.announcements.id, title: s.announcements.title, body: s.announcements.body, publishedAt: s.announcements.publishedAt, className: s.classes.name })
          .from(s.announcements)
          .innerJoin(s.classes, eq(s.announcements.classId, s.classes.id))
          .where(and(inArray(s.announcements.classId, classIds), eq(s.announcements.authorId, user.userId)))
          .orderBy(desc(s.announcements.createdAt))
          .limit(4)
      : Promise.resolve([]),
  ]);

  const memberMap = new Map(memberRows.map((m) => [m.classId, Number(m.v)]));
  const totalStudents = memberRows.reduce((sum, m) => sum + Number(m.v), 0);
  const attTotal = attRows.length;
  const attOk = attRows.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
  const attRate = attTotal ? (attOk / attTotal) * 100 : 0;
  const gradeAvg = gradeRows.length ? gradeRows.reduce((sum, g) => sum + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0), 0) / gradeRows.length : 0;

  const todayWd = isoWeekday(today);
  const todayClasses = scheduleRows.filter((x) => x.dayOfWeek === todayWd).sort((a, b) => a.startTime.localeCompare(b.startTime));

  const trend = Array.from({ length: 14 }, (_, i) => {
    const date = addDaysISO(days14, i);
    const rows = attRows.filter((a) => a.date === date);
    const ok = rows.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
    return { date: date.slice(5), "Ирц (%)": rows.length ? Math.round((ok / rows.length) * 100) : 0 };
  });

  const dist = {
    PRESENT: attRows.filter((a) => a.status === "PRESENT").length,
    LATE: attRows.filter((a) => a.status === "LATE").length,
    ABSENT: attRows.filter((a) => a.status === "ABSENT").length,
    EXCUSED: attRows.filter((a) => a.status === "EXCUSED").length,
  };
  const donut = [
    { name: "Ирсэн", value: dist.PRESENT, color: "#059669" },
    { name: "Хоцорсон", value: dist.LATE, color: "#f59e0b" },
    { name: "Тасалсан", value: dist.ABSENT, color: "#e11d48" },
    { name: "Чөлөөтэй", value: dist.EXCUSED, color: "#0284c7" },
  ].filter((d) => d.value > 0);

  const activeClasses = classes.filter((c) => c.status === "ACTIVE");
  const nextWeekday = todayWd === 7 ? 1 : todayWd + 1;
  const tomorrowClasses = scheduleRows.filter((x) => x.dayOfWeek === nextWeekday).sort((a, b) => a.startTime.localeCompare(b.startTime)).slice(0, 4);

  return (
    <>
      <PageHeading
        icon={LayoutDashboard}
        title={`Сайн байна уу, ${user.firstName}`}
        description={`Өнөөдөр ${formatDate(today)}. Таны бүлгүүдийн ирц, дүн, даалгаврын тойм.`}
        actions={
          <>
            <Link href="/teacher/attendance" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-dark px-3.5 text-[13px] font-semibold text-white hover:bg-brand-deeper">
              <CalendarCheck2 className="h-3.5 w-3.5" /> Ирц бүртгэх
            </Link>
            <Link href="/teacher/grades" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-900/15 bg-white px-3.5 text-[13px] font-semibold text-brand-deeper hover:bg-emerald-50/60">
              <Award className="h-3.5 w-3.5" /> Дүн оруулах
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Миний бүлгүүд" value={classes.length} hint={`Идэвхтэй: ${activeClasses.length}`} icon={Users} tone="emerald" href="/teacher/my-classes" />
        <StatCard label="Сурагчдын тоо" value={totalStudents} hint="Идэвхтэй гишүүд" icon={GraduationCap} tone="sky" href="/teacher/students" />
        <StatCard label="Ирцийн хувь (30 хоног)" value={formatPercent(attRate)} hint={`${attOk}/${attTotal} ирц`} icon={CalendarCheck2} tone="lime" href="/teacher/attendance" />
        <StatCard label="Дундаж амжилт" value={formatPercent(gradeAvg, 1)} hint={`${gradeRows.length} үнэлгээ`} icon={Award} tone="amber" href="/teacher/grades" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <SectionCard
          title="Ирцийн чиг хандлага"
          description="Сүүлийн 14 хоногийн ирцийн хувь"
          className="xl:col-span-2"
        >
          {attTotal === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">Ирцийн бүртгэл байхгүй байна. «Ирц бүртгэх» товчоор эхлээрэй.</p>
          ) : (
            <TrendAreaChart data={trend} xKey="date" series={[{ key: "Ирц (%)", name: "Ирц (%)", color: "#059669" }]} height={260} />
          )}
        </SectionCard>
        <SectionCard title="Ирцийн бүтэц" description="Сүүлийн 30 хоног">
          {donut.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">Мэдээлэл байхгүй.</p>
          ) : (
            <>
              <DonutChart data={donut} height={210} centerValue={formatPercent(attRate)} centerLabel="ирцийн хувь" />
              <div className="mt-2 flex flex-wrap gap-2">
                {Object.entries(dist).map(([k, v]) => (
                  <span key={k} className="rounded-full bg-slate-50 px-2.5 py-1 text-[11.5px] font-medium text-slate-600">{ATTENDANCE_LABELS[k]}: {v}</span>
                ))}
              </div>
            </>
          )}
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <SectionCard title="Өнөөдрийн хичээл" description={`${WEEKDAYS.find((w) => w.value === todayWd)?.label} гараг`} bodyClassName="p-5 pt-3 sm:p-6 sm:pt-3">
          {todayClasses.length === 0 ? (
            <div className="py-4 text-center">
              <p className="text-sm text-slate-500">Өнөөдөр таны хичээл байхгүй байна.</p>
              {tomorrowClasses.length > 0 && (
                <p className="mt-1 text-[12px] text-slate-400">Маргааш ({WEEKDAYS.find((w) => w.value === nextWeekday)?.label}): {tomorrowClasses[0].className} {tomorrowClasses[0].startTime}</p>
              )}
            </div>
          ) : (
            <ul className="space-y-1">
              {todayClasses.map((t) => (
                <li key={t.id} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-slate-50">
                  <span className="flex h-11 w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-deeper text-[11px] font-bold leading-tight text-brand-lime">
                    {t.startTime}<span className="text-[9.5px] font-medium text-emerald-100/60">{t.endTime}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-slate-800">{t.className}</p>
                    <p className="truncate text-[11.5px] text-slate-400">{t.room ? `${t.room} танхим` : "Танхим заагаагүй"}</p>
                  </div>
                  <Link href={`/teacher/attendance?classId=${t.classId}`} className="shrink-0 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11.5px] font-semibold text-emerald-700 hover:bg-emerald-100">Ирц</Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Сүүлийн илгээлтүүд"
          description="Даалгаврын хариултууд"
          action={<Link href="/teacher/homework" className="text-[12.5px] font-semibold text-emerald-700 hover:underline">Бүгд</Link>}
          className="xl:col-span-2"
          bodyClassName="p-0 sm:p-0"
        >
          {subRows.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-slate-500">Одоогоор илгээлт ирээгүй байна.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {subRows.map((sub) => (
                <li key={sub.id} className="flex items-center justify-between gap-3 px-5 py-3 sm:px-6">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800">{fullName(sub.studentLast, sub.studentFirst)}</p>
                    <p className="truncate text-[11.5px] text-slate-400">{sub.assignmentTitle} · {formatDateTime(sub.submittedAt)}</p>
                  </div>
                  <Badge variant={sub.status === "REVIEWED" ? "success" : sub.status === "LATE" ? "purple" : "info"}>
                    {sub.status === "REVIEWED" ? "Шалгасан" : sub.status === "LATE" ? "Хоцорсон" : sub.status === "UNDER_REVIEW" ? "Шалгаж байна" : "Илгээсэн"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <SectionCard title="Бүлгүүдийн дүүргэлт" description="Идэвхтэй бүлгүүд" className="xl:col-span-2">
          {activeClasses.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Танд идэвхтэй бүлэг байхгүй байна.</p>
          ) : (
            <ul className="grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
              {activeClasses.map((c) => {
                const m = memberMap.get(c.id) ?? 0;
                const pct = Math.min(100, Math.round((m / Math.max(1, c.capacity)) * 100));
                return (
                  <li key={c.id}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-[12.5px]">
                      <Link href="/teacher/my-classes" className="truncate font-semibold text-slate-700 hover:text-emerald-700">{c.name}</Link>
                      <span className="shrink-0 tabular-nums text-slate-500">{m}/{c.capacity}</span>
                    </div>
                    <MiniBar value={pct} tone={pct >= 90 ? "amber" : "emerald"} />
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Миний зарлалууд" description="Сүүлийн 4" bodyClassName="p-5 pt-3 sm:p-6 sm:pt-3" action={<Link href="/teacher/announcements" className="text-[12.5px] font-semibold text-emerald-700 hover:underline">Бүгд</Link>}>
          {announcementRows.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Зарлал нийтлээгүй байна.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {announcementRows.map((a) => (
                <li key={a.id} className="py-2.5">
                  <p className="truncate text-[13px] font-semibold text-slate-800">{a.title}</p>
                  <p className="mt-0.5 text-[11.5px] text-slate-400">{a.className} · {a.publishedAt ? formatDateTime(a.publishedAt) : "Ноорог"}</p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/teacher/attendance", label: "Ирц бүртгэх", icon: CalendarCheck2 },
          { href: "/teacher/grades", label: "Дүн бүртгэх", icon: Award },
          { href: "/teacher/homework", label: "Даалгавар өгөх", icon: ClipboardList },
          { href: "/teacher/announcements", label: "Зарлал нийтлэх", icon: Megaphone },
        ].map((q) => (
          <Link key={q.href} href={q.href} className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-[13px] font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-800">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><q.icon className="h-4 w-4" /></span>
            <span className="flex-1">{q.label}</span>
            <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:text-emerald-600" />
          </Link>
        ))}
      </div>
      <div className="mt-5 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[12.5px] text-slate-500">
        <Clock className="h-4 w-4 text-slate-400" />
        <span>Дараагийн хичээлүүд:</span>
        {tomorrowClasses.length === 0 ? <span>маргааш хичээл байхгүй</span> : tomorrowClasses.slice(0, 2).map((t) => (
          <span key={t.id} className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1 font-medium text-slate-600">
            <CalendarDays className="h-3 w-3" /> {t.className} {t.startTime}
          </span>
        ))}
      </div>
      <p className="sr-only">{fullName(user.lastName, user.firstName)} · {teacher.teacherCode} · <FileText className="inline h-3 w-3" /></p>
    </>
  );
}
