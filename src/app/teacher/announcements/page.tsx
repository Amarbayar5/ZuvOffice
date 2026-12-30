import { and, desc, eq } from "drizzle-orm";
import { Megaphone, Pin, Plus, Trash2 } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireTeacherPage } from "@/lib/auth/session";
import { getTeacherClasses } from "@/lib/teacher-scope";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { ModalForm, InlineAction } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { deleteTeacherAnnouncementAction, saveTeacherAnnouncementAction } from "@/app/actions/teacher";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Зарлал" };

export default async function TeacherAnnouncementsPage() {
  const { user, teacher } = await requireTeacherPage();
  const db = await getDb();
  const classes = await getTeacherClasses(teacher.id);

  const announcements = await db
    .select({
      id: s.announcements.id,
      title: s.announcements.title,
      body: s.announcements.body,
      isPinned: s.announcements.isPinned,
      publishedAt: s.announcements.publishedAt,
      createdAt: s.announcements.createdAt,
      classId: s.announcements.classId,
      className: s.classes.name,
    })
    .from(s.announcements)
    .leftJoin(s.classes, eq(s.announcements.classId, s.classes.id))
    .where(and(eq(s.announcements.authorId, user.userId), eq(s.announcements.audienceType, "CLASS")))
    .orderBy(desc(s.announcements.isPinned), desc(s.announcements.createdAt))
    .limit(100);

  const activeClasses = classes.filter((c) => c.status === "ACTIVE" || c.status === "UPCOMING");
  const selectable = activeClasses.length ? activeClasses : classes;

  return (
    <>
      <PageHeading
        icon={Megaphone}
        title="Ангийн зарлал"
        description="Өөрийн бүлгийн сурагчдад зарлал нийтлэх. Зарлал нийтлэгдэхэд тухайн бүлгийн сурагчдад мэдэгдэл очно."
        actions={
          selectable.length > 0 ? (
            <ModalForm
              trigger={<><Plus className="h-3.5 w-3.5" /> Шинэ зарлал</>}
              triggerVariant="primary"
              title="Ангийн зарлал нийтлэх"
              description="Зөвхөн өөрийн хариуцсан бүлэгт зарлал нийтлэх боломжтой."
              action={saveTeacherAnnouncementAction}
              submitLabel="Нийтлэх"
              size="lg"
            >
              <Field label="Бүлэг" required>
                <Select name="classId" required defaultValue="">
                  <option value="">Бүлэг сонгоно уу</option>
                  {selectable.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} — {c.courseTitle}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Гарчиг" required>
                <Input name="title" required minLength={2} maxLength={160} placeholder="Жишээ: Маргаашийн хичээл цагийн өөрчлөлт" />
              </Field>
              <Field label="Агуулга" required>
                <Textarea name="body" required minLength={4} maxLength={4000} rows={6} placeholder="Зарлалын дэлгэрэнгүй мэдээлэл..." />
              </Field>
              <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-[13px] font-medium text-slate-700">
                <Checkbox name="isPinned" />
                Дээд талд бэхлэх
              </label>
            </ModalForm>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Нийт зарлал" value={announcements.length} icon={Megaphone} tone="emerald" />
        <StatCard label="Бэхэлсэн" value={announcements.filter((a) => a.isPinned).length} icon={Pin} tone="amber" />
        <StatCard label="Бүлэг" value={selectable.length} icon={Megaphone} tone="sky" />
      </div>

      <div className="mt-5">
        <SectionCard title={`Миний зарлалууд (${announcements.length})`} bodyClassName="p-0 sm:p-0">
          {announcements.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Megaphone className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-3 text-sm text-slate-500">Зарлал нийтлээгүй байна. «Шинэ зарлал» товчоор эхлээрэй.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {announcements.map((a) => (
                <li key={a.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      {a.isPinned && <Badge variant="warning"><Pin className="h-3 w-3" /> Бэхэлсэн</Badge>}
                      {a.className && <Badge variant="outline">{a.className}</Badge>}
                      <span className="text-[11.5px] text-slate-400">
                        {a.publishedAt ? formatDateTime(a.publishedAt) : formatDateTime(a.createdAt)}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-800">{a.title}</p>
                    <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-slate-600">{a.body}</p>
                  </div>
                  <InlineAction
                    action={deleteTeacherAnnouncementAction}
                    fields={{ id: a.id }}
                    variant="ghost"
                    size="xs"
                    className="shrink-0 text-rose-600 hover:bg-rose-50"
                    confirm={`«${a.title}» зарлалыг устгах уу?`}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Устгах
                  </InlineAction>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
      <p className="mt-4 text-[12px] text-slate-400">
        Захиргаанаас нийтэлсэн ерөнхий зарлалыг сурагчид өөрсдийн portal дээр харна. Та зөвхөн өөрийн нийтэлсэн зарлалыг устгах боломжтой.
      </p>
    </>
  );
}
