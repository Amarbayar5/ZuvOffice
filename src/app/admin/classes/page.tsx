import Link from "next/link";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import { ArrowRight, CalendarDays, Layers, Pencil, Plus, Trash2, UserCheck, Users } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard, MiniBar } from "@/components/portal/ui";
import { ModalForm, InlineAction } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { archiveClassAction, saveClassAction } from "@/app/actions/admin-academics";
import { CLASS_STATUS_LABELS, WEEKDAYS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { shortName } from "@/lib/utils";

export const metadata = { title: "Бүлгүүд" };

export default async function AdminClassesPage() {
  await requireRolePage("ADMIN");
  const db = await getDb();

  const [classes, courses, teachers, years, memberCounts, schedules] = await Promise.all([
    db
      .select({
        id: s.classes.id,
        name: s.classes.name,
        code: s.classes.code,
        courseId: s.classes.courseId,
        teacherId: s.classes.teacherId,
        academicYearId: s.classes.academicYearId,
        room: s.classes.room,
        capacity: s.classes.capacity,
        scheduleNote: s.classes.scheduleNote,
        status: s.classes.status,
        startDate: s.classes.startDate,
        endDate: s.classes.endDate,
        courseTitle: s.courses.title,
        courseCategory: s.courses.category,
        teacherLast: s.users.lastName,
        teacherFirst: s.users.firstName,
      })
      .from(s.classes)
      .innerJoin(s.courses, eq(s.classes.courseId, s.courses.id))
      .leftJoin(s.teachers, eq(s.classes.teacherId, s.teachers.id))
      .leftJoin(s.users, eq(s.teachers.userId, s.users.id))
      .where(and(isNull(s.classes.deletedAt), sql`${s.classes.status} <> 'ARCHIVED'`))
      .orderBy(sql`${s.classes.createdAt} desc`),
    db
      .select({ id: s.courses.id, title: s.courses.title })
      .from(s.courses)
      .where(and(isNull(s.courses.deletedAt), sql`${s.courses.status} <> 'ARCHIVED'`))
      .orderBy(sql`${s.courses.title} asc`),
    db
      .select({ id: s.teachers.id, lastName: s.users.lastName, firstName: s.users.firstName })
      .from(s.teachers)
      .innerJoin(s.users, eq(s.teachers.userId, s.users.id))
      .where(isNull(s.teachers.deletedAt))
      .orderBy(sql`${s.users.lastName} asc`),
    db.select().from(s.academicYears).orderBy(sql`${s.academicYears.startDate} desc`),
    db
      .select({ classId: s.classStudents.classId, v: count() })
      .from(s.classStudents)
      .where(eq(s.classStudents.status, "ACTIVE"))
      .groupBy(s.classStudents.classId),
    db.select().from(s.schedules).orderBy(s.schedules.dayOfWeek, s.schedules.startTime),
  ]);
  const memberMap = new Map(memberCounts.map((m) => [m.classId, Number(m.v)]));
  const scheduleMap = new Map<string, typeof schedules>();
  for (const sc of schedules) {
    const arr = scheduleMap.get(sc.classId) ?? [];
    arr.push(sc);
    scheduleMap.set(sc.classId, arr);
  }

  const fields = (c?: (typeof classes)[number]) => (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Бүлгийн нэр" required className="sm:col-span-2">
        <Input name="name" required maxLength={120} defaultValue={c?.name} placeholder="Жишээ: IELTS Evening A" />
      </Field>
      <Field label="Бүлгийн код" required hint="Латин үсэг, тоо, зураас. Давхардашгүй.">
        <Input name="code" required minLength={2} maxLength={30} pattern="[A-Za-z0-9_-]+" defaultValue={c?.code} placeholder="IELTS-A-01" className="uppercase" />
      </Field>
      <Field label="Төлөв" required>
        <Select name="status" defaultValue={c?.status ?? "ACTIVE"}>
          <option value="UPCOMING">Эхлэх гэж буй</option>
          <option value="ACTIVE">Идэвхтэй</option>
          <option value="COMPLETED">Дууссан</option>
        </Select>
      </Field>
      <Field label="Сургалт" required>
        <Select name="courseId" required defaultValue={c?.courseId ?? ""}>
          <option value="">Сургалт сонгоно уу</option>
          {courses.map((co) => <option key={co.id} value={co.id}>{co.title}</option>)}
        </Select>
      </Field>
      <Field label="Хариуцсан багш">
        <Select name="teacherId" defaultValue={c?.teacherId ?? ""}>
          <option value="">Сонгоогүй</option>
          {teachers.map((t) => <option key={t.id} value={t.id}>{shortName(t.lastName, t.firstName)}</option>)}
        </Select>
      </Field>
      <Field label="Хичээлийн жил">
        <Select name="academicYearId" defaultValue={c?.academicYearId ?? ""}>
          <option value="">Сонгоогүй</option>
          {years.map((y) => <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? " (одоогийн)" : ""}</option>)}
        </Select>
      </Field>
      <Field label="Танхим">
        <Input name="room" maxLength={80} defaultValue={c?.room ?? ""} placeholder="201 тоот" />
      </Field>
      <Field label="Багтаамж" required>
        <Input name="capacity" type="number" min={1} max={100} required defaultValue={c?.capacity ?? 12} />
      </Field>
      <Field label="Сурагчдын тоо (мэдээлэл)">
        <Input value={c ? String(memberMap.get(c.id) ?? 0) : "0"} readOnly disabled className="bg-slate-50" />
      </Field>
      <Field label="Эхлэх огноо">
        <Input name="startDate" type="date" defaultValue={c?.startDate ?? ""} />
      </Field>
      <Field label="Дуусах огноо">
        <Input name="endDate" type="date" defaultValue={c?.endDate ?? ""} />
      </Field>
      <Field label="Хуваарийн тэмдэглэл" className="sm:col-span-2" hint="Цаг хуваарийг бүлгийн дэлгэрэнгүй хуудаснаас нэмнэ.">
        <Textarea name="scheduleNote" maxLength={160} defaultValue={c?.scheduleNote ?? ""} rows={2} placeholder="Жишээ: Даваа/Лхагва/Баасан орой" />
      </Field>
    </div>
  );

  const totalStudents = classes.reduce((sum, c) => sum + (memberMap.get(c.id) ?? 0), 0);

  return (
    <>
      <PageHeading
        icon={Layers}
        title="Бүлгүүд"
        description="Сургалтын бүлэг, багш, сурагчдын бүрэлдэхүүн, хичээлийн цагийн хуваарийг удирдана."
        actions={
          <ModalForm
            trigger={<><Plus className="h-3.5 w-3.5" /> Шинэ бүлэг</>}
            title="Шинэ бүлэг үүсгэх"
            action={saveClassAction}
            submitLabel="Үүсгэх"
            triggerVariant="primary"
            size="lg"
          >
            {fields()}
          </ModalForm>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Идэвхтэй бүлэг" value={classes.filter((c) => c.status === "ACTIVE").length} icon={Layers} tone="emerald" />
        <StatCard label="Бүлэгт суралцаж буй сурагч" value={totalStudents} icon={Users} tone="sky" hint="Давхар тооцоогүй" />
        <StatCard label="Багшгүй бүлэг" value={classes.filter((c) => !c.teacherId).length} icon={UserCheck} tone="amber" />
      </div>

      {classes.length === 0 ? (
        <SectionCard title="Бүлэг байхгүй" className="mt-5">
          <p className="text-sm text-slate-500">Эхлээд сургалт үүсгээд, дараа нь бүлэг нэмнэ үү.</p>
        </SectionCard>
      ) : (
        <div className="mt-5 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {classes.map((c) => {
            const members = memberMap.get(c.id) ?? 0;
            const percent = Math.min(100, Math.round((members / Math.max(1, c.capacity)) * 100));
            const scs = scheduleMap.get(c.id) ?? [];
            return (
              <article key={c.id} className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge variant={c.status === "ACTIVE" ? "success" : c.status === "UPCOMING" ? "info" : "neutral"}>{CLASS_STATUS_LABELS[c.status]}</Badge>
                      <Badge variant="outline">{c.courseCategory}</Badge>
                    </div>
                    <Link href={`/admin/classes/${c.id}`} className="font-display text-[17px] font-bold text-brand-deeper hover:text-emerald-700">{c.name}</Link>
                    <p className="mt-0.5 text-[12.5px] text-slate-500">{c.courseTitle} · <span className="font-mono">{c.code}</span></p>
                  </div>
                  <Link href={`/admin/classes/${c.id}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100" aria-label="Дэлгэрэнгүй">
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-[12px]">
                    <span className="text-slate-500">Дүүргэлт</span>
                    <span className="font-semibold tabular-nums text-slate-700">{members} / {c.capacity} сурагч</span>
                  </div>
                  <MiniBar value={percent} tone={percent >= 90 ? "amber" : "emerald"} />
                </div>

                <div className="mt-4 space-y-1.5 text-[12px] text-slate-600">
                  <p className="flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                    {c.teacherLast ? shortName(c.teacherLast, c.teacherFirst) : <span className="text-amber-600">Багш томилоогүй</span>}
                    {c.room && <span className="text-slate-400">· {c.room}</span>}
                  </p>
                  <p className="flex items-start gap-1.5">
                    <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    {scs.length === 0 ? (
                      <span className="text-slate-400">Цаг хуваарь оруулаагүй</span>
                    ) : (
                      <span>
                        {scs.slice(0, 3).map((sc) => `${WEEKDAYS.find((w) => w.value === sc.dayOfWeek)?.short} ${sc.startTime}`).join(" · ")}
                        {scs.length > 3 ? ` +${scs.length - 3}` : ""}
                      </span>
                    )}
                  </p>
                  {(c.startDate || c.endDate) && (
                    <p className="text-[11.5px] text-slate-400">{formatDate(c.startDate)} — {formatDate(c.endDate)}</p>
                  )}
                </div>

                <div className="mt-auto flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-3.5">
                  <ModalForm
                    trigger={<><Pencil className="h-3.5 w-3.5" /> Засах</>}
                    triggerVariant="ghost"
                    triggerSize="xs"
                    title={`${c.name} — засах`}
                    action={saveClassAction}
                    submitLabel="Хадгалах"
                    size="lg"
                  >
                    <input type="hidden" name="id" value={c.id} />
                    {fields(c)}
                  </ModalForm>
                  <InlineAction
                    action={archiveClassAction}
                    fields={{ id: c.id }}
                    variant="ghost"
                    size="xs"
                    className="text-rose-600 hover:bg-rose-50"
                    confirm={`«${c.name}» бүлгийг архивлах уу?`}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Архивлах
                  </InlineAction>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
