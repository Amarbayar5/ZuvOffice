import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { ExternalLink, Eye, Image as ImageIcon, Newspaper, Pencil, Plus, Star, Tag, Trash2 } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { ModalForm, InlineAction, StandaloneForm } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { createCategoryAction, deleteNewsAction, saveNewsAction } from "@/app/actions/admin-content";
import { NEWS_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Мэдээ" };

export default async function AdminNewsPage() {
  await requireRolePage("ADMIN");
  const db = await getDb();
  const [news, categories] = await Promise.all([
    db
      .select({
        id: s.news.id,
        slug: s.news.slug,
        title: s.news.title,
        excerpt: s.news.excerpt,
        content: s.news.content,
        categoryId: s.news.categoryId,
        imageUrl: s.news.imageUrl,
        status: s.news.status,
        isFeatured: s.news.isFeatured,
        publishedAt: s.news.publishedAt,
        updatedAt: s.news.updatedAt,
        categoryName: s.newsCategories.name,
        authorLast: s.users.lastName,
        authorFirst: s.users.firstName,
      })
      .from(s.news)
      .leftJoin(s.newsCategories, eq(s.news.categoryId, s.newsCategories.id))
      .leftJoin(s.users, eq(s.news.authorId, s.users.id))
      .orderBy(desc(s.news.createdAt)),
    db.select().from(s.newsCategories).orderBy(s.newsCategories.name),
  ]);

  const fields = (n?: (typeof news)[number]) => (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Гарчиг" required className="sm:col-span-2">
          <Input name="title" required maxLength={180} defaultValue={n?.title} placeholder="Мэдээний гарчиг" />
        </Field>
        <Field label="Slug" hint="Хоосон бол гарчгаас автоматаар үүснэ. Жижиг латин үсэг, зураас.">
          <Input name="slug" maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={n?.slug} placeholder="shine-medee" />
        </Field>
        <Field label="Ангилал">
          <Select name="categoryId" defaultValue={n?.categoryId ?? ""}>
            <option value="">Ангилалгүй</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Товч агуулга" required className="sm:col-span-2">
          <Textarea name="excerpt" required maxLength={400} rows={2} defaultValue={n?.excerpt} placeholder="Жагсаалтад харагдах 1-2 өгүүлбэр." />
        </Field>
        <Field label="Үндсэн агуулга" required className="sm:col-span-2" hint="Мөр хоосон орвол тусдаа догол мөр болно.">
          <Textarea name="content" required maxLength={20000} rows={9} defaultValue={n?.content} placeholder="Мэдээний дэлгэрэнгүй агуулга..." />
        </Field>
        <Field label="Зургийн холбоос" hint="/api/files/... эсвэл https://...">
          <Input name="imageUrl" maxLength={500} defaultValue={n?.imageUrl ?? ""} placeholder="/brand/cover.jpg" />
        </Field>
        <Field label="Эсвэл зураг байршуулах" hint="JPG, PNG, WEBP, GIF. Хамгийн ихдээ 5MB.">
          <Input type="file" name="imageFile" accept="image/jpeg,image/png,image/webp,image/gif" className="file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-[12px] file:font-semibold file:text-emerald-700" />
        </Field>
        <Field label="Төлөв" required>
          <Select name="status" defaultValue={n?.status ?? "DRAFT"}>
            <option value="DRAFT">Ноорог</option>
            <option value="PUBLISHED">Нийтлэгдсэн</option>
            <option value="ARCHIVED">Архивласан</option>
          </Select>
        </Field>
        <div className="flex items-end">
          <label className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-[13px] font-medium text-slate-700">
            <Checkbox name="isFeatured" defaultChecked={n?.isFeatured ?? false} />
            Онцлох мэдээ
          </label>
        </div>
      </div>
    </>
  );

  const published = news.filter((n) => n.status === "PUBLISHED").length;
  const drafts = news.filter((n) => n.status === "DRAFT").length;

  return (
    <>
      <PageHeading
        icon={Newspaper}
        title="Мэдээний удирдлага"
        description="Нийтийн сайтын мэдээ, ангиллыг удирдана. Ноорог мэдээ сайтад харагдахгүй."
        actions={
          <>
            <ModalForm trigger={<><Tag className="h-3.5 w-3.5" /> Ангилал</>} triggerVariant="outline" title="Шинэ мэдээний ангилал" action={createCategoryAction} submitLabel="Нэмэх" size="sm">
              <Field label="Ангиллын нэр" required>
                <Input name="name" required maxLength={60} placeholder="Жишээ: Элсэлт" />
              </Field>
            </ModalForm>
            <ModalForm trigger={<><Plus className="h-3.5 w-3.5" /> Шинэ мэдээ</>} triggerVariant="primary" title="Шинэ мэдээ нэмэх" action={saveNewsAction} submitLabel="Хадгалах" size="xl">
              {fields()}
            </ModalForm>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Нийт мэдээ" value={news.length} icon={Newspaper} tone="emerald" />
        <StatCard label="Нийтлэгдсэн" value={published} icon={Eye} tone="sky" />
        <StatCard label="Ноорог" value={drafts} icon={Pencil} tone="amber" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <SectionCard title={`Мэдээнүүд (${news.length})`} bodyClassName="p-0 sm:p-0">
            {news.length === 0 ? (
              <p className="px-6 py-14 text-center text-sm text-slate-500">Мэдээ байхгүй байна. «Шинэ мэдээ» товчоор эхлээрэй.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {news.map((n) => (
                  <article key={n.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:px-6">
                    <div className="h-20 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-28">
                      {n.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={n.imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-slate-300"><ImageIcon className="h-6 w-6" /></span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant={n.status === "PUBLISHED" ? "success" : n.status === "DRAFT" ? "warning" : "neutral"}>{NEWS_STATUS_LABELS[n.status]}</Badge>
                        {n.isFeatured && <Badge variant="purple"><Star className="h-3 w-3" /> Онцлох</Badge>}
                        {n.categoryName && <Badge variant="outline">{n.categoryName}</Badge>}
                      </div>
                      <h3 className="line-clamp-1 font-semibold text-slate-800">{n.title}</h3>
                      <p className="mt-0.5 line-clamp-1 text-[12px] text-slate-400">{n.excerpt}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {n.publishedAt ? `Нийтэлсэн: ${formatDateTime(n.publishedAt)}` : `Үүсгэсэн: ${formatDateTime(n.updatedAt)}`}
                        {n.authorLast ? ` · ${n.authorLast} ${n.authorFirst}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1">
                      {n.status === "PUBLISHED" && (
                        <Link href={`/news/${n.slug}`} target="_blank" className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-emerald-700">
                          <ExternalLink className="h-3.5 w-3.5" /> Сайт
                        </Link>
                      )}
                      <ModalForm trigger={<><Pencil className="h-3.5 w-3.5" /> Засах</>} triggerVariant="ghost" triggerSize="xs" title="Мэдээ засах" action={saveNewsAction} submitLabel="Хадгалах" size="xl">
                        <input type="hidden" name="id" value={n.id} />
                        {fields(n)}
                      </ModalForm>
                      <InlineAction action={deleteNewsAction} fields={{ id: n.id }} variant="ghost" size="xs" className="text-rose-600 hover:bg-rose-50" confirm={`«${n.title}» мэдээг бүрмөсөн устгах уу?`}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </InlineAction>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard title="Ангиллууд" description="Мэдээг ангилалаар шүүхэд хэрэглэгдэнэ.">
            {categories.length === 0 ? (
              <p className="text-[13px] text-slate-500">Ангилал байхгүй.</p>
            ) : (
              <ul className="space-y-1.5">
                {categories.map((c) => {
                  const count = news.filter((n) => n.categoryId === c.id).length;
                  return (
                    <li key={c.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-[13px]">
                      <span className="font-medium text-slate-700">{c.name}</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-500">{count}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="mb-2 text-[12px] font-semibold text-slate-500">Шинэ ангилал нэмэх</p>
              <StandaloneForm action={createCategoryAction} submitLabel="Нэмэх" submitVariant="secondary" submitClassName="w-full">
                <Field label="Ангиллын нэр" required>
                  <Input name="name" required maxLength={60} placeholder="Жишээ: Үйл ажиллагаа" />
                </Field>
              </StandaloneForm>
            </div>
          </SectionCard>

          <SectionCard title="Нийтлэх зөвлөмж">
            <ul className="space-y-2 text-[12.5px] leading-relaxed text-slate-500">
              <li>• Гарчиг товч, тодорхой байх (60 тэмдэгт орчим).</li>
              <li>• Товч агуулга нь жагсаалт болон Facebook хуваалцахад харагдана.</li>
              <li>• Зураг 16:9 харьцаатай байвал гоё харагдана.</li>
              <li>• Нийтлэхээс өмнө «Ноорог» төлөвөөр хадгалж, урьдчилан харна уу.</li>
            </ul>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
