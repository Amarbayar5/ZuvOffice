import Link from "next/link";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import { BookOpen, Clock, ExternalLink, Pencil, Plus, Star, Trash2, Users } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { ModalForm, InlineAction } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { archiveCourseAction, saveCourseAction } from "@/app/actions/admin-academics";
import { COURSE_STATUS_LABELS } from "@/lib/constants";
import { formatMnt } from "@/lib/format";
import { shortName } from "@/lib/utils";

export const metadata = { title: "Сургалтууд" };

const CATEGORIES = ["Хэлний сургалт", "Математик", "Программчлал", "Ерөнхий боловсрол", "Урлаг", "Ур чадвар", "Бусад"];

export default async function AdminCoursesPage() {
  await requireRolePage("ADMIN");
  const db = await getDb();
  const [courses, teachers, classCounts] = await Promise.all([
    db
      .select({
        id: s.courses.id,
        slug: s.courses.slug,
        title: s.courses.title,
        summary: s.courses.summary,
        description: s.courses.description,
        category: s.courses.category,
        targetAge: s.courses.targetAge,
        duration: s.courses.duration,
        scheduleText: s.courses.scheduleText,
        monthlyFee: s.courses.monthlyFee,
        capacity: s.courses.capacity,
        status: s.courses.status,
        isFeatured: s.courses.isFeatured,
        teacherId: s.courses.teacherId,
        imageUrl: s.courses.imageUrl,
        deletedAt: s.courses.deletedAt,
        teacherLast: s.users.lastName,
        teacherFirst: s.users.firstName,
      })
      .from(s.courses)
      .leftJoin(s.teachers, eq(s.courses.teacherId, s.teachers.id))
      .leftJoin(s.users, eq(s.teachers.userId, s.users.id))
      .where(isNull(s.courses.deletedAt))
      .orderBy(sql`${s.courses.createdAt} asc`),
    db
      .select({ id: s.teachers.id, lastName: s.users.lastName, firstName: s.users.firstName })
      .from(s.teachers)
      .innerJoin(s.users, eq(s.teachers.userId, s.users.id))
      .where(and(isNull(s.teachers.deletedAt), isNull(s.teachers.deletedAt)))
      .orderBy(sql`${s.users.lastName} asc`),
    db
      .select({ courseId: s.classes.courseId, v: count() })
      .from(s.classes)
      .where(isNull(s.classes.deletedAt))
      .groupBy(s.classes.courseId),
  ]);
  const classMap = new Map(classCounts.map((c) => [c.courseId, Number(c.v)]));

  const fields = (c?: (typeof courses)[number]) => (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Сургалтын нэр" required className="sm:col-span-2">
          <Input name="title" required maxLength={120} defaultValue={c?.title} placeholder="Жишээ: Англи хэл — IELTS бэлтгэл" />
        </Field>
        <Field label="Товч тайлбар" required className="sm:col-span-2">
          <Textarea name="summary" required maxLength={300} defaultValue={c?.summary} rows={2} placeholder="Карт болон жагсаалтад харагдах 1-2 өгүүлбэр." />
        </Field>
        <Field label="Дэлгэрэнгүй тайлбар" required className="sm:col-span-2" hint="Мөр хоосон орвол тусдаа догол мөр болно.">
          <Textarea name="description" required maxLength={5000} defaultValue={c?.description} rows={5} />
        </Field>
        <Field label="Ангилал" required>
          <Input name="category" required list="course-categories" maxLength={60} defaultValue={c?.category} placeholder="Хэлний сургалт" />
        </Field>
        <Field label="Slug" hint="Хоосон бол нэрнээс автоматаар үүснэ.">
          <Input name="slug" maxLength={90} defaultValue={c?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="ielts-beltgel" />
        </Field>
        <Field label="Зорилтот нас / анги">
          <Input name="targetAge" maxLength={60} defaultValue={c?.targetAge ?? ""} placeholder="14-18 нас" />
        </Field>
        <Field label="Үргэлжлэх хугацаа">
          <Input name="duration" maxLength={80} defaultValue={c?.duration ?? ""} placeholder="3 сар / 24 хичээл" />
        </Field>
        <Field label="Хичээлийн цагийн товч">
          <Input name="scheduleText" maxLength={120} defaultValue={c?.scheduleText ?? ""} placeholder="Даваа, Лхагва, Баасан 17:00" />
        </Field>
        <Field label="Сард төлөх төлбөр (₮)" required>
          <Input name="monthlyFee" type="number" min={0} step={1000} required defaultValue={c?.monthlyFee ?? 0} />
        </Field>
        <Field label="Бүлгийн багтаамж" required>
          <Input name="capacity" type="number" min={1} max={200} required defaultValue={c?.capacity ?? 12} />
        </Field>
        <Field label="Хариуцсан багш">
          <Select name="teacherId" defaultValue={c?.teacherId ?? ""}>
            <option value="">Сонгоогүй</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>{shortName(t.lastName, t.firstName)}</option>
            ))}
          </Select>
        </Field>
        <Field label="Төлөв" required>
          <Select name="status" defaultValue={c?.status ?? "DRAFT"}>
            <option value="DRAFT">Ноорог</option>
            <option value="PUBLISHED">Нийтлэгдсэн</option>
          </Select>
        </Field>
        <Field label="Зургийн холбоос" hint="Сонголтоор: /api/files/... эсвэл https://..." className="sm:col-span-2">
          <Input name="imageUrl" maxLength={500} defaultValue={c?.imageUrl ?? ""} placeholder="/brand/cover.jpg" />
        </Field>
      </div>
      <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-[13px] font-medium text-slate-700">
        <Checkbox name="isFeatured" defaultChecked={c?.isFeatured ?? false} />
        Нүүр хуудасны онцлох хэсэгт харуулах
      </label>
      <datalist id="course-categories">
        {CATEGORIES.map((c) => <option key={c} value={c} />)}
      </datalist>
    </>
  );

  const published = courses.filter((c) => c.status === "PUBLISHED").length;
  const drafts = courses.filter((c) => c.status === "DRAFT").length;

  return (
    <>
      <PageHeading
        icon={BookOpen}
        title="Сургалтууд"
        description="Нийтийн сайт дээр харагдах сургалтын хөтөлбөрүүд, төлбөр, багтаамж, нийтлэлийн төлөвийг удирдана."
        actions={
          <ModalForm
            trigger={<><Plus className="h-3.5 w-3.5" /> Шинэ сургалт</>}
            title="Шинэ сургалт үүсгэх"
            action={saveCourseAction}
            submitLabel="Үүсгэх"
            triggerVariant="primary"
            size="xl"
          >
            {fields()}
          </ModalForm>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Нийтэлсэн сургалт" value={published} icon={BookOpen} tone="emerald" />
        <StatCard label="Ноорог сургалт" value={drafts} icon={Pencil} tone="amber" />
        <StatCard label="Нийт бүлэг" value={classCounts.reduce((sum, c) => sum + Number(c.v), 0)} icon={Users} tone="sky" href="/admin/classes" />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {courses.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 lg:col-span-2">
            Сургалт үүсгээгүй байна. «Шинэ сургалт» товчоор эхлээрэй.
          </div>
        )}
        {courses.map((c) => (
          <article key={c.id} className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  <Badge variant={c.status === "PUBLISHED" ? "success" : "warning"}>{COURSE_STATUS_LABELS[c.status]}</Badge>
                  {c.isFeatured && <Badge variant="purple"><Star className="h-3 w-3" /> Онцлох</Badge>}
                  <Badge variant="outline">{c.category}</Badge>
                </div>
                <h3 className="font-display text-[17px] font-bold text-brand-deeper">{c.title}</h3>
                <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-slate-500">{c.summary}</p>
              </div>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <BookOpen className="h-5 w-5" />
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 text-[12px] text-slate-600 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">Төлбөр</p>
                <p className="mt-0.5 font-semibold text-slate-800">{formatMnt(c.monthlyFee)}<span className="font-normal text-slate-400"> /сар</span></p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">Багтаамж</p>
                <p className="mt-0.5 font-semibold text-slate-800">{c.capacity} сурагч</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">Бүлэг</p>
                <p className="mt-0.5 font-semibold text-slate-800">{classMap.get(c.id) ?? 0} бүлэг</p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-slate-500">
              {c.teacherLast ? <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> {shortName(c.teacherLast, c.teacherFirst)}</span> : <span className="text-amber-600">Багш томилоогүй</span>}
              {c.duration && <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {c.duration}</span>}
              {c.targetAge && <span>{c.targetAge}</span>}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-3">
              {c.status === "PUBLISHED" && (
                <Link href={`/courses/${c.slug}`} target="_blank" className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-emerald-700">
                  <ExternalLink className="h-3.5 w-3.5" /> Сайт дээр
                </Link>
              )}
              <ModalForm
                trigger={<><Pencil className="h-3.5 w-3.5" /> Засах</>}
                triggerVariant="ghost"
                triggerSize="xs"
                title={`${c.title} — засах`}
                action={saveCourseAction}
                submitLabel="Хадгалах"
                size="xl"
              >
                <input type="hidden" name="id" value={c.id} />
                {fields(c)}
              </ModalForm>
              <InlineAction
                action={archiveCourseAction}
                fields={{ id: c.id }}
                variant="ghost"
                size="xs"
                className="text-rose-600 hover:bg-rose-50"
                confirm={`«${c.title}» сургалтыг архивлах уу? Нийтийн сайтад харагдахаа болино.`}
              >
                <Trash2 className="h-3.5 w-3.5" /> Архивлах
              </InlineAction>
            </div>
          </article>
        ))}
      </div>
      <SectionCard title="Зөвлөмж" className="mt-5">
        <p className="text-[13px] leading-relaxed text-slate-500">
          Сургалтыг <strong>Нийтлэгдсэн</strong> төлөвт оруулснаар нийтийн сайтын «Сургалтууд» болон нүүр хуудсанд харагдана. Сургалт бүрт бүлэг үүсгэж, багш, хичээлийн цаг, сурагчдыг <Link href="/admin/classes" className="font-semibold text-emerald-700 hover:underline">«Бүлгүүд»</Link> хэсэгт удирдана.
        </p>
      </SectionCard>
    </>
  );
}
