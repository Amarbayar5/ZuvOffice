import Link from "next/link";
import { and, count, desc, eq, gte, inArray, isNull, ne, sql } from "drizzle-orm";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  BookOpen,
  CalendarCheck2,
  ClipboardList,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  Mail,
  Plus,
  TrendingUp,
  Users,
} from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { StatCard, SectionCard, MiniBar } from "@/components/portal/ui";
import { DonutChart, SimpleBarChart, TrendAreaChart } from "@/components/portal/charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  APPLICATION_STATUS_COLORS,
  APPLICATION_STATUS_LABELS,
  ATTENDANCE_LABELS,
  INVOICE_STATUS_LABELS,
  WEEKDAYS,
} from "@/lib/constants";
import { addDaysISO, formatDate, formatDateTime, formatMnt, formatPercent, isoWeekday, startOfMonthISO, todayISO } from "@/lib/format";
import { shortName } from "@/lib/utils";

export const metadata = { title: "Хянах самбар" };

export default async function AdminDashboardPage() {
  await requireRolePage("ADMIN");
  const db = await getDb();
  const today = todayISO();
  const monthStart = startOfMonthISO();
  const days30 = addDaysISO(today, -30);
  const days14 = addDaysISO(today, -13);

  const [
    studentRows,
    teacherRows,
    classRows,
    courseRows,
    appRows,
    contactNewRows,
    invoiceRows,
    paymentRows,
    attendanceRows,
    appRecentRows,
    scheduleRows,
    memberRows,
    auditRows,
  ] = await Promise.all([
    db
      .select({ status: s.students.enrollmentStatus, createdAt: s.students.createdAt })
      .from(s.students)
      .where(isNull(s.students.deletedAt)),
    db
      .select({ id: s.teachers.id })
      .from(s.teachers)
      .innerJoin(s.users, eq(s.teachers.userId, s.users.id))
      .where(and(isNull(s.teachers.deletedAt), eq(s.users.status, "ACTIVE"))),
    db
      .select({ id: s.classes.id, name: s.classes.name, code: s.classes.code, capacity: s.classes.capacity, status: s.classes.status, room: s.classes.room, courseTitle: s.courses.title })
      .from(s.classes)
      .innerJoin(s.courses, eq(s.classes.courseId, s.courses.id))
      .where(and(isNull(s.classes.deletedAt), ne(s.classes.status, "ARCHIVED"))),
    db
      .select({ id: s.courses.id })
      .from(s.courses)
      .where(and(eq(s.courses.status, "PUBLISHED"), isNull(s.courses.deletedAt))),
    db.select({ status: s.applications.status, createdAt: s.applications.createdAt }).from(s.applications),
    db.select({ v: count() }).from(s.contactMessages).where(eq(s.contactMessages.status, "NEW")),
    db
      .select({ id: s.invoices.id, amount: s.invoices.amount, status: s.invoices.status, dueDate: s.invoices.dueDate })
      .from(s.invoices),
    db
      .select({ invoiceId: s.payments.invoiceId, amount: s.payments.amount, paidAt: s.payments.paidAt, method: s.payments.method })
      .from(s.payments),
    db
      .select({ date: s.attendanceSessions.date, status: s.attendance.status })
      .from(s.attendance)
      .innerJoin(s.attendanceSessions, eq(s.attendance.sessionId, s.attendanceSessions.id))
      .where(gte(s.attendanceSessions.date, days30)),
    db
      .select({
        id: s.applications.id,
        code: s.applications.applicationCode,
        name: s.applications.studentFullName,
        grade: s.applications.grade,
        phone: s.applications.guardianPhone,
        status: s.applications.status,
        createdAt: s.applications.createdAt,
        courseTitle: s.courses.title,
      })
      .from(s.applications)
      .leftJoin(s.courses, eq(s.applications.courseId, s.courses.id))
      .orderBy(desc(s.applications.createdAt))
      .limit(5),
    db
      .select({
        id: s.schedules.id,
        dayOfWeek: s.schedules.dayOfWeek,
        startTime: s.schedules.startTime,
        endTime: s.schedules.endTime,
        room: s.schedules.room,
        className: s.classes.name,
        courseTitle: s.courses.title,
        teacherLast: s.users.lastName,
        teacherFirst: s.users.firstName,
      })
      .from(s.schedules)
      .innerJoin(s.classes, eq(s.schedules.classId, s.classes.id))
      .innerJoin(s.courses, eq(s.classes.courseId, s.courses.id))
      .leftJoin(s.teachers, eq(s.classes.teacherId, s.teachers.id))
      .leftJoin(s.users, eq(s.teachers.userId, s.users.id))
      .where(and(isNull(s.classes.deletedAt), ne(s.classes.status, "ARCHIVED"))),
    db
      .select({ classId: s.classStudents.classId, v: count() })
      .from(s.classStudents)
      .where(eq(s.classStudents.status, "ACTIVE"))
      .groupBy(s.classStudents.classId),
    db
      .select({ action: s.auditLogs.action, entityType: s.auditLogs.entityType, createdAt: s.auditLogs.createdAt, actorRole: s.auditLogs.actorRole })
      .from(s.auditLogs)
      .orderBy(desc(s.auditLogs.createdAt))
      .limit(6),
  ]);

  const activeStudents = studentRows.filter((r) => r.status === "ACTIVE").length;
  const newApps = appRows.filter((r) => r.status === "NEW").length;
  const contactNew = Number(contactNewRows[0]?.v ?? 0);
  const paidByInvoice = new Map<string, number>();
  for (const p of paymentRows) paidByInvoice.set(p.invoiceId, (paidByInvoice.get(p.invoiceId) ?? 0) + p.amount);
  const outstandingInvoices = invoiceRows.filter((i) => i.status === "UNPAID" || i.status === "PARTIAL");
  const outstanding = outstandingInvoices.reduce((sum, i) => sum + Math.max(0, i.amount - (paidByInvoice.get(i.id) ?? 0)), 0);
  const overdueCount = outstandingInvoices.filter((i) => i.dueDate < today).length;
  const collectedThisMonth = paymentRows.filter((p) => p.paidAt >= monthStart).reduce((sum, p) => sum + p.amount, 0);

  const attTotal = attendanceRows.length;
  const attPresent = attendanceRows.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
  const attRate = attTotal ? (attPresent / attTotal) * 100 : 0;
  const attDist = {
    PRESENT: attendanceRows.filter((r) => r.status === "PRESENT").length,
    LATE: attendanceRows.filter((r) => r.status === "LATE").length,
    ABSENT: attendanceRows.filter((r) => r.status === "ABSENT").length,
    EXCUSED: attendanceRows.filter((r) => r.status === "EXCUSED").length,
  };

  const memberMap = new Map(memberRows.map((m) => [m.classId, Number(m.v)]));
  const activeClasses = classRows.filter((c) => c.status === "ACTIVE");
  const classFill = activeClasses
    .map((c) => ({ ...c, members: memberMap.get(c.id) ?? 0 }))
    .sort((a, b) => b.members / Math.max(1, b.capacity) - a.members / Math.max(1, a.capacity))
    .slice(0, 6);

  // Last 6 months keys (Asia/Ulaanbaatar)
  const months: { key: string; label: string }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 15);
    months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: `${d.getMonth() + 1}-р сар` });
  }
  const monthTrend = months.map((m) => {
    const apps = appRows.filter((a) => todayISO(a.createdAt).slice(0, 7) === m.key).length;
    const paid = paymentRows.filter((p) => p.paidAt.slice(0, 7) === m.key).reduce((sum, p) => sum + p.amount, 0);
    return { month: m.label, "Хүсэлт": apps, "Төлбөр (мян.₮)": Math.round(paid / 1000) };
  });

  // Last 14 days attendance percentage
  const dayTrend = Array.from({ length: 14 }, (_, i) => {
    const date = addDaysISO(days14, i);
    const rows = attendanceRows.filter((r) => r.date === date);
    const ok = rows.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
    return { date: date.slice(5), "Ирц (%)": rows.length ? Math.round((ok / rows.length) * 100) : 0 };
  });

  const attendanceDonut = [
    { name: "Ирсэн", value: attDist.PRESENT, color: "#059669" },
    { name: "Хоцорсон", value: attDist.LATE, color: "#f59e0b" },
    { name: "Тасалсан", value: attDist.ABSENT, color: "#e11d48" },
    { name: "Чөлөөтэй", value: attDist.EXCUSED, color: "#0284c7" },
  ].filter((d) => d.value > 0);

  const enrollmentDonut = [
    { name: "Идэвхтэй", value: activeStudents, color: "#064e3b" },
    { name: "Түр зогссон", value: studentRows.filter((r) => r.status === "PAUSED").length, color: "#f59e0b" },
    { name: "Төгссөн", value: studentRows.filter((r) => r.status === "GRADUATED").length, color: "#0ea5e9" },
  ].filter((d) => d.value > 0);

  const todayWd = isoWeekday(today);
  const tomorrowWd = todayWd === 7 ? 1 : todayWd + 1;
  const timetable = scheduleRows
    .filter((r) => r.dayOfWeek === todayWd || r.dayOfWeek === tomorrowWd)
    .sort((a, b) => (a.dayOfWeek - b.dayOfWeek) || a.startTime.localeCompare(b.startTime))
    .slice(0, 6);

  const statusLabels: Record<string, string> = { ACTIVE: "Идэвхтэй", PAUSED: "Түр зогссон", GRADUATED: "Төгссөн" };

  return (
    <>
      <PageHeading
        icon={LayoutDashboard}
        title="Хянах самбар"
        description={`Өнөөдөр ${formatDate(today)}. Сургалтын үйл ажиллагааны бодит үзүүлэлтүүд.`}
        actions={
          <>
            <Link href="/admin/students"><Button size="sm" variant="outline"><Plus className="h-4 w-4" /> Сурагч бүртгэх</Button></Link>
            <Link href="/admin/applications"><Button size="sm"><ClipboardList className="h-4 w-4" /> Хүсэлтүүд {newApps > 0 && <span className="rounded-full bg-brand-lime px-1.5 text-[10px] font-bold text-brand-deeper">{newApps}</span>}</Button></Link>
          </>
        }
      />

      {(overdueCount > 0 || contactNew > 0) && (
        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          {overdueCount > 0 && (
            <Link href="/admin/payments" className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900 transition hover:bg-amber-100">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
              <span className="flex-1"><strong>{overdueCount} нэхэмжлэл</strong> төлөх хугацаа хэтэрсэн байна. Нийт үлдэгдэл {formatMnt(outstanding)}.</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          {contactNew > 0 && (
            <Link href="/admin/applications#messages" className="flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-[13px] text-sky-900 transition hover:bg-sky-100">
              <Mail className="h-5 w-5 shrink-0 text-sky-600" />
              <span className="flex-1"><strong>{contactNew} шинэ мессеж</strong> холбоо барих хэсэгт ирсэн байна.</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Идэвхтэй сурагч" value={activeStudents} hint={`Нийт бүртгэл: ${studentRows.length}`} icon={GraduationCap} tone="emerald" href="/admin/students" />
        <StatCard label="Багш нар" value={teacherRows.length} hint="Идэвхтэй бүртгэл" icon={Users} tone="sky" href="/admin/teachers" />
        <StatCard label="Идэвхтэй бүлэг" value={activeClasses.length} hint={`Нийт бүлэг: ${classRows.length}`} icon={BookOpen} tone="lime" href="/admin/classes" />
        <StatCard label="Нийтэлсэн сургалт" value={courseRows.length} hint="Нийтийн сайт дээр харагдана" icon={BookOpen} tone="violet" href="/admin/courses" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Шинэ хүсэлт" value={newApps} hint={`Нийт хүсэлт: ${appRows.length}`} icon={ClipboardList} tone="amber" href="/admin/applications" />
        <StatCard label="Ирцийн хувь (30 хоног)" value={formatPercent(attRate)} hint={`${attPresent}/${attTotal} ирц`} icon={CalendarCheck2} tone="emerald" href="/admin/attendance" />
        <StatCard label="Энэ сарын орлого" value={formatMnt(collectedThisMonth)} hint={`Нийт төлбөр: ${paymentRows.length}`} icon={Banknote} tone="dark" href="/admin/payments" />
        <StatCard label="Үлдэгдэл авлага" value={formatMnt(outstanding)} hint={`${outstandingInvoices.length} нэхэмжлэл`} icon={CreditCard} tone="rose" href="/admin/payments" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <SectionCard
          title="Хүсэлт ба төлбөрийн чиг хандлага"
          description="Сүүлийн 6 сар — шинэ бүртгэлийн хүсэлт болон бүртгэгдсэн төлбөр"
          className="xl:col-span-2"
          action={<Link href="/admin/reports" className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-emerald-700 hover:underline"><TrendingUp className="h-3.5 w-3.5" /> Тайлан</Link>}
        >
          <TrendAreaChart
            data={monthTrend}
            xKey="month"
            series={[
              { key: "Хүсэлт", name: "Бүртгэлийн хүсэлт", color: "#059669" },
              { key: "Төлбөр (мян.₮)", name: "Төлбөр (мян.₮)", color: "#0ea5e9" },
            ]}
            height={280}
          />
        </SectionCard>

        <SectionCard title="Сурагчдын төлөв" description="Бүртгэлийн төлөвөөр">
          {enrollmentDonut.length > 0 ? (
            <>
              <DonutChart data={enrollmentDonut} height={210} centerValue={String(studentRows.length)} centerLabel="нийт сурагч" />
              <div className="mt-2 flex flex-wrap gap-2">
                {enrollmentDonut.map((d) => (
                  <span key={d.name} className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2.5 py-1 text-[11.5px] font-medium text-slate-600">
                    <span className="h-2 w-2 rounded-full" style={{ background: d.color }} /> {d.name}: {d.value}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">Сурагчийн мэдээлэл байхгүй байна.</p>
          )}
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <SectionCard title="Сүүлийн 14 хоногийн ирц" description="Ирсэн + хоцорсон сурагчдын эзлэх хувь" className="xl:col-span-2">
          <SimpleBarChart data={dayTrend} xKey="date" series={[{ key: "Ирц (%)", name: "Ирц (%)", color: "#0f766e" }]} height={240} />
        </SectionCard>
        <SectionCard title="Ирцийн бүтэц" description="Сүүлийн 30 хоног">
          {attendanceDonut.length > 0 ? (
            <DonutChart data={attendanceDonut} height={220} centerValue={formatPercent(attRate)} centerLabel="ирцийн хувь" />
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">Ирцийн бүртгэл байхгүй байна.</p>
          )}
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <SectionCard
          title="Сүүлийн бүртгэлийн хүсэлтүүд"
          description="Нийтийн сайтаас ирсэн хүсэлтүүд"
          action={<Link href="/admin/applications" className="text-[12.5px] font-semibold text-emerald-700 hover:underline">Бүгдийг харах</Link>}
          className="xl:col-span-2"
          bodyClassName="p-0 sm:p-0"
        >
          {appRecentRows.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-slate-500">Одоогоор хүсэлт ирээгүй байна.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Хүсэлт</th>
                    <th>Сурагч</th>
                    <th>Сургалт</th>
                    <th>Огноо</th>
                    <th>Төлөв</th>
                  </tr>
                </thead>
                <tbody>
                  {appRecentRows.map((a) => (
                    <tr key={a.id}>
                      <td className="font-mono text-[12px] text-slate-500">{a.code}</td>
                      <td>
                        <p className="font-semibold text-slate-800">{a.name}</p>
                        <p className="text-[11.5px] text-slate-400">{a.grade} · {a.phone}</p>
                      </td>
                      <td className="text-[12.5px] text-slate-600">{a.courseTitle ?? "Ерөнхий зөвлөгөө"}</td>
                      <td className="whitespace-nowrap text-[12px] text-slate-500">{formatDateTime(a.createdAt)}</td>
                      <td>
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${APPLICATION_STATUS_COLORS[a.status]}`}>
                          {APPLICATION_STATUS_LABELS[a.status]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Бүлгийн дүүргэлт" description="Идэвхтэй бүлгүүд, багтаамжийн эзлэх хувь">
          {classFill.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Идэвхтэй бүлэг байхгүй.</p>
          ) : (
            <ul className="space-y-3.5">
              {classFill.map((c) => {
                const percent = Math.min(100, Math.round((c.members / Math.max(1, c.capacity)) * 100));
                return (
                  <li key={c.id}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-[12.5px]">
                      <Link href={`/admin/classes/${c.id}`} className="truncate font-semibold text-slate-700 hover:text-emerald-700">{c.name}</Link>
                      <span className="shrink-0 tabular-nums text-slate-500">{c.members}/{c.capacity} · {percent}%</span>
                    </div>
                    <MiniBar value={percent} tone={percent >= 90 ? "amber" : "emerald"} />
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <SectionCard title="Өнөөдөр ба маргаашийн хичээл" description="Цаг хуваарийн дагуу" bodyClassName="p-5 pt-3 sm:p-6 sm:pt-3">
          {timetable.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Хичээлийн хуваарь байхгүй байна.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {timetable.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2.5">
                  <span className={`flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xl text-[10px] font-bold leading-tight ${t.dayOfWeek === todayWd ? "bg-brand-deeper text-brand-lime" : "bg-slate-100 text-slate-500"}`}>
                    {WEEKDAYS.find((w) => w.value === t.dayOfWeek)?.short}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-slate-800">{t.className}</p>
                    <p className="truncate text-[11.5px] text-slate-400">{t.courseTitle}{t.teacherLast ? ` · ${shortName(t.teacherLast, t.teacherFirst)}` : ""}</p>
                  </div>
                  <span className="shrink-0 text-right text-[12px] font-semibold tabular-nums text-slate-600">{t.startTime}<br /><span className="font-normal text-slate-400">{t.endTime}{t.room ? ` · ${t.room}` : ""}</span></span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Сүүлийн үйлдлүүд" description="Аудитын бүртгэлээс" action={<Link href="/admin/audit-logs" className="text-[12.5px] font-semibold text-emerald-700 hover:underline">Бүгд</Link>} className="xl:col-span-2">
          {auditRows.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Аудитын бүртгэл хоосон.</p>
          ) : (
            <ul className="space-y-2.5">
              {auditRows.map((a, i) => (
                <li key={i} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50/70 px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Badge variant="outline">{a.actorRole}</Badge>
                    <code className="truncate text-[12px] font-semibold text-slate-700">{a.action}</code>
                    <span className="hidden truncate text-[11.5px] text-slate-400 sm:inline">· {a.entityType}</span>
                  </div>
                  <span className="shrink-0 text-[11.5px] text-slate-400">{formatDateTime(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/admin/attendance", label: "Ирц бүртгэх / засах", icon: CalendarCheck2 },
          { href: "/admin/grades", label: "Дүнгийн удирдлага", icon: GraduationCap },
          { href: "/admin/homework", label: "Даалгаврууд", icon: ClipboardList },
          { href: "/admin/announcements", label: "Зарлал нийтлэх", icon: Mail },
        ].map((q) => (
          <Link key={q.href} href={q.href} className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-[13px] font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-800">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><q.icon className="h-4 w-4" /></span>
            <span className="flex-1">{q.label}</span>
            <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:text-emerald-600" />
          </Link>
        ))}
      </div>
      <span className="sr-only">{Object.entries(statusLabels).map(([k, v]) => `${k}:${v}`).join(", ")} {Object.entries(ATTENDANCE_LABELS).length} {Object.entries(INVOICE_STATUS_LABELS).length}</span>
    </>
  );
}
