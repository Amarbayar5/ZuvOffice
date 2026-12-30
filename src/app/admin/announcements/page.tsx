import { desc, eq } from "drizzle-orm";
import { Megaphone, Pencil, Pin, Plus, Send, Trash2 } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { ModalForm, InlineAction } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { deleteAnnouncementAction, saveAnnouncementAction } from "@/app/actions/admin-academics";
import { formatDateTime, formatRelative } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Зарлал" };

const AUDIENCE_LABELS: Record<string, string> = {
  ALL: "Бүх хэрэглэгч",
  ROLE: "Тодорхой эрх",
  CLASS: "Тодорхой бүлэг",
  COURSE: "Тодорхой сургалт",
};

export default async function AdminAnnouncementsPage() {
  await requireRolePage("ADMIN");
  const db = await getDb();
  const [announcements, classes, courses] = await Promise.all([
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
        createdAt: s.announcements.createdAt,
        updatedAt: s.announcements.updatedAt,
        authorLast: s.users.lastName,
        authorFirst: s.users.firstName,
        authorEmail: s.users.email,
      })
      .from(s.announcements)
      .leftJoin(s.users, eq(s.announcements.authorId, s.users.id))
      .orderBy(desc(s.announcements.isPinned), desc(s.announcements.createdAt))
      .limit(80),
    db
      .select({ id: s.classes.id, name: s.classes.name })
      .from(s.classes)
      .where(eq(s.classes.status, "ACTIVE"))
      .orderBy(s.classes.name),
    db.select({ id: s.courses.id, title: s.courses.title }).from(s.courses).orderBy(s.courses.title),
  ]);

  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const courseMap = new Map(courses.map((c) => [c.id, c.title]));

  const fields = (a?: (typeof announcements)[number]) => (
    <>
      <Field label="Гарчиг" required>
        <Input name="title" required maxLength={160} defaultValue={a?.title} placeholder="Жишээ: Маргааш хичээл 17:00 цагт эхэлнэ" />
      </Field>
      <Field label="Агуулга" required>
        <Textarea name="body" required maxLength={4000} rows={5} defaultValue={a?.body} placeholder="Зарлын дэлгэрэнгүй мэдээлэл..." />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Хүлээн авагч" required hint="Сонгосон төрлийн дагуу доорх тохирох талбар хэрэгжинэ.">
          <Select name="audienceType" defaultValue={a?.audienceType ?? "ALL"}>
            <option value="ALL">Бүх хэрэглэгч</option>
            <option value="ROLE">Тодорхой эрх (багш / сурагч / админ)</option>
            <option value="CLASS">Тодорхой бүлэг</option>
            <option value="COURSE">Тодорхой сургалтын бүх сурагч</option>
          </Select>
        </Field>
        <Field label="Эрх (ROLE сонгосон үед)">
          <Select name="targetRole" defaultValue={a?.targetRole ?? ""}>
            <option value="">—</option>
            <option value="STUDENT">Сурагч</option>
            <option value="TEACHER">Багш</option>
            <option value="ADMIN">Администратор</option>
          </Select>
        </Field>
        <Field label="Бүлэг (CLASS сонгосон үед)">
          <Select name="classId" defaultValue={a?.classId ?? ""}>
            <option value="">—</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Сургалт (COURSE сонгосон үед)">
          <Select name="courseId" defaultValue={a?.courseId ?? ""}>
            <option value="">—</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </Select>
        </Field>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
        <label className="flex flex-1 items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-[13px] font-medium text-slate-700">
          <Checkbox name="isPinned" defaultChecked={a?.isPinned ?? false} />
          Дээд талд бэхлэх
        </label>
        <label className="flex flex-1 items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-[13px] font-medium text-slate-700">
          <Checkbox name="publish" defaultChecked={a ? Boolean(a.publishedAt) : true} />
          Нэн даруй нийтлэх (мэдэгдэл илгээнэ)
        </label>
      </div>
    </>
  );

  const publishedCount = announcements.filter((a) => a.publishedAt).length;
  const pinnedCount = announcements.filter((a) => a.isPinned).length;

  return (
    <>
      <PageHeading
        icon={Megaphone}
        title="Зарлал"
        description="Портал хэрэглэгчдэд зарлал нийтэлж, сонгосон бүлэг/эрхэд мэдэгдэл илгээнэ."
        actions={
          <ModalForm
            trigger={<><Plus className="h-3.5 w-3.5" /> Шинэ зарлал</>}
            title="Шинэ зарлал нийтлэх"
            action={saveAnnouncementAction}
            submitLabel="Хадгалах"
            triggerVariant="primary"
            size="lg"
          >
            {fields()}
          </ModalForm>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Нийт зарлал" value={announcements.length} icon={Megaphone} tone="emerald" />
        <StatCard label="Нийтлэгдсэн" value={publishedCount} icon={Send} tone="sky" />
        <StatCard label="Бэхэлсэн" value={pinnedCount} icon={Pin} tone="lime" />
      </div>

      <div className="mt-5 space-y-3">
        {announcements.length === 0 && (
          <SectionCard title="Зарлал байхгүй">
            <p className="text-sm text-slate-500">«Шинэ зарлал» товчоор эхний зарлалаа нийтлээрэй.</p>
          </SectionCard>
        )}
        {announcements.map((a) => {
          const target =
            a.audienceType === "CLASS"
              ? classMap.get(a.classId ?? "") ?? "Бүлэг"
              : a.audienceType === "COURSE"
                ? courseMap.get(a.courseId ?? "") ?? "Сургалт"
                : a.audienceType === "ROLE"
                  ? a.targetRole === "STUDENT" ? "Сурагчид" : a.targetRole === "TEACHER" ? "Багш нар" : "Администраторууд"
                  : "Бүх хэрэглэгч";
          return (
            <article key={a.id} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-1.5">
                    {a.publishedAt ? <Badge variant="success">Нийтлэгдсэн</Badge> : <Badge variant="warning">Ноорог</Badge>}
                    {a.isPinned && <Badge variant="purple"><Pin className="h-3 w-3" /> Бэхэлсэн</Badge>}
                    <Badge variant="outline">{AUDIENCE_LABELS[a.audienceType]}: {target}</Badge>
                  </div>
                  <h3 className="font-display text-[16.5px] font-bold text-brand-deeper">{a.title}</h3>
                  <p className="mt-1.5 whitespace-pre-line text-[13px] leading-relaxed text-slate-600">{a.body}</p>
                  <p className="mt-3 text-[11.5px] text-slate-400">
                    {a.authorLast ? fullName(a.authorLast, a.authorFirst) : "Систем"} ·{" "}
                    {a.publishedAt ? `${formatDateTime(a.publishedAt)} (${formatRelative(a.publishedAt)})` : `Үүсгэсэн: ${formatDateTime(a.createdAt)}`}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1">
                  <ModalForm
                    trigger={<><Pencil className="h-3.5 w-3.5" /> Засах</>}
                    triggerVariant="ghost"
                    triggerSize="xs"
                    title="Зарлал засах"
                    action={saveAnnouncementAction}
                    submitLabel="Хадгалах"
                    size="lg"
                  >
                    <input type="hidden" name="id" value={a.id} />
                    {fields(a)}
                  </ModalForm>
                  <InlineAction
                    action={deleteAnnouncementAction}
                    fields={{ id: a.id }}
                    variant="ghost"
                    size="xs"
                    className="text-rose-600 hover:bg-rose-50"
                    confirm={`«${a.title}» зарлалыг устгах уу?`}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Устгах
                  </InlineAction>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
