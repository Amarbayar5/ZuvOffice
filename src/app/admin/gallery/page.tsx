import { desc } from "drizzle-orm";
import { Eye, EyeOff, Images, Pencil, Plus, Trash2 } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { ModalForm, InlineAction } from "@/components/portal/action-form";
import { Field, Input, Textarea, Checkbox } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { deleteGalleryAction, saveGalleryAction } from "@/app/actions/admin-content";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Цомог" };

export default async function AdminGalleryPage() {
  await requireRolePage("ADMIN");
  const db = await getDb();
  const items = await db.select().from(s.galleryItems).orderBy(s.galleryItems.sortOrder, desc(s.galleryItems.createdAt));

  const fields = (item?: (typeof items)[number]) => (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Зургийн гарчиг" required className="sm:col-span-2">
        <Input name="title" required maxLength={120} defaultValue={item?.title} placeholder="Жишээ: Бага бүлгийн хичээл" />
      </Field>
      <Field label="Тайлбар" className="sm:col-span-2">
        <Textarea name="description" maxLength={300} rows={2} defaultValue={item?.description ?? ""} placeholder="Зургийн товч тайлбар" />
      </Field>
      <Field label="Зургийн холбоос" hint="/api/files/... эсвэл https://...">
        <Input name="imageUrl" maxLength={500} defaultValue={item?.imageUrl ?? ""} placeholder="/brand/cover.jpg" />
      </Field>
      <Field label="Эсвэл зураг байршуулах" hint="JPG, PNG, WEBP, GIF (5MB хүртэл).">
        <Input type="file" name="imageFile" accept="image/jpeg,image/png,image/webp,image/gif" className="file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-[12px] file:font-semibold file:text-emerald-700" />
      </Field>
      <Field label="Эрэмбэ" hint="Бага тоо эхэнд харагдана.">
        <Input name="sortOrder" type="number" min={0} max={999} defaultValue={item?.sortOrder ?? 0} />
      </Field>
      <div className="flex items-end">
        <label className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-[13px] font-medium text-slate-700">
          <Checkbox name="isPublished" defaultChecked={item?.isPublished ?? true} />
          Нийтийн сайтад нийтлэх
        </label>
      </div>
    </div>
  );

  const published = items.filter((i) => i.isPublished).length;

  return (
    <>
      <PageHeading
        icon={Images}
        title="Зургийн цомог"
        description="Нийтийн сайтын «Цомог» хэсэгт харагдах зургуудыг удирдана. Зургийг байршуулах эсвэл холбоосоор нэмнэ."
        actions={
          <ModalForm trigger={<><Plus className="h-3.5 w-3.5" /> Зураг нэмэх</>} triggerVariant="primary" title="Цомогт зураг нэмэх" action={saveGalleryAction} submitLabel="Нэмэх" size="lg">
            {fields()}
          </ModalForm>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Нийт зураг" value={items.length} icon={Images} tone="emerald" />
        <StatCard label="Нийтлэгдсэн" value={published} icon={Eye} tone="sky" />
        <StatCard label="Нуугдсан" value={items.length - published} icon={EyeOff} tone="amber" />
      </div>

      <div className="mt-5">
        <SectionCard title={`Цомгийн зургууд (${items.length})`} bodyClassName="p-5 sm:p-6">
          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-14 text-center">
              <Images className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-3 text-sm text-slate-500">Цомогт зураг байхгүй байна. «Зураг нэмэх» товчоор эхлээрэй.</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((item) => (
                <article key={item.id} className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="relative aspect-[4/3] bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" />
                    <div className="absolute left-2 top-2 flex gap-1">
                      <Badge variant={item.isPublished ? "success" : "warning"}>{item.isPublished ? "Нийтлэгдсэн" : "Нуугдсан"}</Badge>
                    </div>
                    <span className="absolute right-2 top-2 rounded-full bg-brand-deeper/80 px-2 py-0.5 text-[10.5px] font-semibold text-white backdrop-blur">#{item.sortOrder}</span>
                  </div>
                  <div className="p-3.5">
                    <h3 className="truncate text-[13.5px] font-semibold text-slate-800">{item.title}</h3>
                    <p className="mt-0.5 line-clamp-2 min-h-[32px] text-[12px] leading-relaxed text-slate-500">{item.description || "Тайлбаргүй"}</p>
                    <p className="mt-1 text-[10.5px] text-slate-400">Нэмсэн: {formatDateTime(item.createdAt)}</p>
                    <div className="mt-3 flex items-center justify-end gap-1 border-t border-slate-100 pt-2.5">
                      <ModalForm trigger={<><Pencil className="h-3.5 w-3.5" /> Засах</>} triggerVariant="ghost" triggerSize="xs" title="Зураг засах" action={saveGalleryAction} submitLabel="Хадгалах" size="lg">
                        <input type="hidden" name="id" value={item.id} />
                        {fields(item)}
                      </ModalForm>
                      <InlineAction action={deleteGalleryAction} fields={{ id: item.id }} variant="ghost" size="xs" className="text-rose-600 hover:bg-rose-50" confirm={`«${item.title}» зургийг цомгоос устгах уу?`}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </InlineAction>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </>
  );
}
