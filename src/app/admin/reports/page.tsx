import Link from "next/link";
import { and, count, eq, gte, isNull, ne, sql } from "drizzle-orm";
import { Award, BarChart3, CalendarCheck2, ClipboardList as ClipboardIcon, CreditCard, Download, FileBarChart2, Users } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard, MiniBar } from "@/components/portal/ui";
import { DonutChart, SimpleBarChart, TrendAreaChart } from "@/components/portal/charts";
import { addDaysISO, formatDateShort, formatMnt, formatPercent, todayISO } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Тайлан" };

export default async function AdminReportsPage() {
  await requireRolePage("ADMIN");
  const db = await getDb();
  const today = todayISO();
  const from60 = addDaysISO(today, -59);

  const [attendanceRows, gradeRows, classRows, memberRows, invoiceRows, paymentRows, appRows, teacherRows] = await Promise.all([
    db
      .select({ date: s.attendanceSessions.date, status: s.attendance.status, classId: s.attendanceSessions.classId, className: s.classes.name })
      .from(s.attendance)
      .innerJoin(s.attendanceSessions, eq(s.attendance.sessionId, s.attendanceSessions.id))
      .innerJoin(s.classes, eq(s.attendanceSessions.classId, s.classes.id))
      .where(gte(s.attendanceSessions.date, from60)),
    db
      .select({ classId: s.grades.classId, className: s.classes.name, score: s.grades.score, maxScore: s.grades.maxScore, type: s.grades.assessmentType })
      .from(s.grades)
      .innerJoin(s.classes, eq(s.grades.classId, s.classes.id)),
    db
      .select({ id: s.classes.id, name: s.classes.name, capacity: s.classes.capacity, courseTitle: s.courses.title, teacherLast: s.users.lastName, teacherFirst: s.users.firstName })
      .from(s.classes)
      .innerJoin(s.courses, eq(s.classes.courseId, s.courses.id))
      .leftJoin(s.teachers, eq(s.classes.teacherId, s.teachers.id))
      .leftJoin(s.users, eq(s.teachers.userId, s.users.id))
      .where(and(isNull(s.classes.deletedAt), ne(s.classes.status, "ARCHIVED"))),
    db
      .select({ classId: s.classStudents.classId, v: count() })
      .from(s.classStudents)
      .where(eq(s.classStudents.status, "ACTIVE"))
      .groupBy(s.classStudents.classId),
    db.select({ id: s.invoices.id, amount: s.invoices.amount, status: s.invoices.status, dueDate: s.invoices.dueDate }).from(s.invoices),
    db.select({ invoiceId: s.payments.invoiceId, amount: s.payments.amount, paidAt: s.payments.paidAt }).from(s.payments),
    db.select({ status: s.applications.status, createdAt: s.applications.createdAt }).from(s.applications),
    db
      .select({ id: s.teachers.id, lastName: s.users.lastName, firstName: s.users.firstName })
      .from(s.teachers)
      .innerJoin(s.users, eq(s.teachers.userId, s.users.id))
      .where(isNull(s.teachers.deletedAt)),
  ]);

  const memberMap = new Map(memberRows.map((m) => [m.classId, Number(m.v)]));
  const paidMap = new Map<string, number>();
  for (const p of paymentRows) paidMap.set(p.invoiceId, (paidMap.get(p.invoiceId) ?? 0) + p.amount);

  // Attendance per class
  const attByClass = classRows.map((c) => {
    const rows = attendanceRows.filter((a) => a.classId === c.id);
    const ok = rows.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
    return {
      name: c.name,
      "Ирц (%)": rows.length ? Math.round((ok / rows.length) * 100) : 0,
      "Хичээл": rows.length,
    };
  }).filter((c) => c["Хичээл"] > 0);

  // Attendance trend 8 weeks
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const start = addDaysISO(today, -7 * (7 - i) - 6);
    const end = addDaysISO(start, 6);
    const rows = attendanceRows.filter((a) => a.date >= start && a.date <= end);
    const ok = rows.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
    return { name: `${formatDateShort(start).slice(5)}`, "Ирц (%)": rows.length ? Math.round((ok / rows.length) * 100) : 0 };
  });

  // Grade average per class
  const gradeByClass = classRows.map((c) => {
    const rows = gradeRows.filter((g) => g.classId === c.id);
    const avg = rows.length ? rows.reduce((sum, g) => sum + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0), 0) / rows.length : 0;
    return { name: c.name, avg, count: rows.length };
  }).filter((g) => g.count > 0).sort((a, b) => b.avg - a.avg);

  // Revenue by month (last 6 months)
  const months: { key: string; label: string }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 15);
    months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: `${d.getMonth() + 1}-р сар` });
  }
  const revenue = months.map((m) => ({
    month: m.label,
    "Төлбөр (мян.₮)": Math.round(paymentRows.filter((p) => p.paidAt.slice(0, 7) === m.key).reduce((sum, p) => sum + p.amount, 0) / 1000),
    "Нэхэмжлэл (мян.₮)": Math.round(invoiceRows.filter((i) => i.status !== "VOID" && i.dueDate.slice(0, 7) === m.key).reduce((sum, i) => sum + i.amount, 0) / 1000),
  }));

  const totalAtt = attendanceRows.length;
  const attOk = attendanceRows.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
  const attRate = totalAtt ? (attOk / totalAtt) * 100 : 0;

  const gradeAvg = gradeRows.length
    ? gradeRows.reduce((sum, g) => sum + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0), 0) / gradeRows.length
    : 0;
  const totalInvoiced = invoiceRows.filter((i) => i.status !== "VOID").reduce((sum, i) => sum + i.amount, 0);
  const totalCollected = invoiceRows.filter((i) => i.status !== "VOID").reduce((sum, i) => sum + (paidMap.get(i.id) ?? 0), 0);
  const collectionRate = totalInvoiced ? (totalCollected / totalInvoiced) * 100 : 0;

  const approved = appRows.filter((a) => a.status === "APPROVED").length;
  const conversion = appRows.length ? (approved / appRows.length) * 100 : 0;

  // Enrollment by grade
  const byGrade = await db
    .select({ grade: s.students.grade, v: count() })
    .from(s.students)
    .where(and(isNull(s.students.deletedAt), eq(s.students.enrollmentStatus, "ACTIVE")))
    .groupBy(s.students.grade)
    .orderBy(sql`count(*) desc`);

  // Teacher workload
  const teacherLoad = teacherRows.map((t) => ({
    name: fullName(t.lastName, t.firstName),
    classes: classRows.filter((c) => c.teacherLast === t.lastName && c.teacherFirst === t.firstName).length,
  })).filter((t) => t.classes > 0).sort((a, b) => b.classes - a.classes);

  return (
    <>
      <PageHeading
        icon={FileBarChart2}
        title="Тайлан ба аналитик"
        description="Сурагчдын ирц, дүн, төлбөрийн цуглуулалт, бүртгэлийн хүсэлтийн бодит үзүүлэлтүүд. Бүх тоо мэдээллийн сангаас шууд тооцогдоно."
        actions={
          <>
            <a href="/api/export?type=attendance" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-900/15 bg-white px-3.5 text-[12.5px] font-semibold text-brand-deeper hover:bg-emerald-50/60"><Download className="h-3.5 w-3.5" /> Ирц</a>
            <a href="/api/export?type=grades" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-900/15 bg-white px-3.5 text-[12.5px] font-semibold text-brand-deeper hover:bg-emerald-50/60"><Download className="h-3.5 w-3.5" /> Дүн</a>
            <a href="/api/export?type=students" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-dark px-3.5 text-[12.5px] font-semibold text-white hover:bg-brand-deeper"><Download className="h-3.5 w-3.5" /> Сурагчид</a>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ирцийн хувь (60 хоног)" value={formatPercent(attRate)} hint={`${attOk}/${totalAtt} ирц`} icon={CalendarCheck2} tone="emerald" />
        <StatCard label="Дундаж амжилт" value={formatPercent(gradeAvg, 1)} hint={`${gradeRows.length} үнэлгээ`} icon={Award} tone="sky" />
        <StatCard label="Төлбөрийн цуглуулалт" value={formatPercent(collectionRate)} hint={`${formatMnt(totalCollected)} / ${formatMnt(totalInvoiced)}`} icon={CreditCard} tone="lime" />
        <StatCard label="Хүсэлтийн батлагдалт" value={formatPercent(conversion)} hint={`${approved}/${appRows.length} хүсэлт`} icon={ClipboardIcon} tone="amber" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <SectionCard title="Орлого ба нэхэмжлэл" description="Сүүлийн 6 сар (мян.₮)" className="xl:col-span-2">
          <TrendAreaChart
            data={revenue}
            xKey="month"
            series={[
              { key: "Төлбөр (мян.₮)", name: "Бодит орлого", color: "#059669" },
              { key: "Нэхэмжлэл (мян.₮)", name: "Нэхэмжилсэн", color: "#0ea5e9" },
            ]}
            height={280}
          />
        </SectionCard>
        <SectionCard title="Ангийн хүүхдийн тоо" description="Идэвхтэй сурагчид, ангиллаар">
          {byGrade.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">Мэдээлэл байхгүй.</p>
          ) : (
            <DonutChart
              data={byGrade.map((g, i) => ({ name: g.grade, value: Number(g.v), color: ["#064e3b", "#059669", "#0ea5e9", "#f59e0b", "#8b5cf6", "#e11d48", "#14b8a6"][i % 7] }))}
              height={230}
              centerValue={String(byGrade.reduce((sum, g) => sum + Number(g.v), 0))}
              centerLabel="идэвхтэй сурагч"
            />
          )}
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <SectionCard title="Бүлгийн ирцийн харьцуулалт" description="Сүүлийн 60 хоног">
          {attByClass.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">Ирцийн мэдээлэл байхгүй.</p>
          ) : (
            <SimpleBarChart data={attByClass} xKey="name" series={[{ key: "Ирц (%)", name: "Ирц (%)", color: "#0f766e" }]} height={280} />
          )}
        </SectionCard>
        <SectionCard title="Ирцийн чиг хандлага" description="Сүүлийн 8 долоо хоног">
          <SimpleBarChart data={weeks} xKey="name" series={[{ key: "Ирц (%)", name: "Ирц (%)", color: "#059669" }]} height={280} />
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <SectionCard title="Бүлгийн дундаж амжилт" description="Үнэлгээний дунджаар" className="xl:col-span-2">
          {gradeByClass.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">Үнэлгээ байхгүй.</p>
          ) : (
            <ul className="space-y-3.5">
              {gradeByClass.map((g) => (
                <li key={g.name}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-[12.5px]">
                    <span className="truncate font-semibold text-slate-700">{g.name} <span className="font-normal text-slate-400">· {g.count} үнэлгээ</span></span>
                    <span className="shrink-0 font-bold tabular-nums text-slate-700">{g.avg.toFixed(1)}%</span>
                  </div>
                  <MiniBar value={g.avg} tone={g.avg >= 80 ? "emerald" : g.avg >= 60 ? "amber" : "rose"} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <div className="space-y-5">
          <SectionCard title="Бүлгийн дүүргэлт" description="Сурагчдын тоо / багтаамж" bodyClassName="p-5 pt-4 sm:p-6 sm:pt-4">
            {classRows.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">Бүлэг байхгүй.</p>
            ) : (
              <ul className="space-y-3">
                {classRows.map((c) => {
                  const m = memberMap.get(c.id) ?? 0;
                  const pct = Math.min(100, Math.round((m / Math.max(1, c.capacity)) * 100));
                  return (
                    <li key={c.id}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-[12px]">
                        <Link href={`/admin/classes/${c.id}`} className="truncate font-semibold text-slate-700 hover:text-emerald-700">{c.name}</Link>
                        <span className="shrink-0 tabular-nums text-slate-500">{m}/{c.capacity}</span>
                      </div>
                      <MiniBar value={pct} tone={pct >= 90 ? "amber" : "emerald"} />
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>
          <SectionCard title="Багшийн ачаалал" description="Бүлгийн тоо" bodyClassName="p-5 pt-4 sm:p-6 sm:pt-4">
            {teacherLoad.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">Багш бүлэггүй байна.</p>
            ) : (
              <ul className="space-y-2">
                {teacherLoad.map((t) => (
                  <li key={t.name} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-[12.5px]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700"><Users className="h-3.5 w-3.5 text-slate-400" /> {t.name}</span>
                    <span className="font-semibold text-slate-600">{t.classes} бүлэг</span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      <p className="mt-5 flex items-center gap-1.5 text-[12px] text-slate-400">
        <BarChart3 className="h-3.5 w-3.5" /> Тайлангийн тооцоолол нь Улаанбаатарын цагийн бүсээр (UTC+8) хийгдэнэ. CSV экспорт нь аудит бүртгэлд бүртгэгдэнэ.
      </p>
    </>
  );
}
