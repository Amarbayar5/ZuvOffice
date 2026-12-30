import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { ArrowRight, BookOpen, CalendarDays } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { formatDate } from "@/lib/format";
import { PageHero } from "@/components/public/page-hero";

export const metadata: Metadata = {
  title: "Мэдээ ба зөвлөгөө",
  description: "ЗӨВ ОФФИС боловсролын төвийн мэдээ, зарлал, элсэлт, сурагч, эцэг эхчүүдэд зориулсан практик зөвлөгөө.",
};

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const sp = await searchParams;
  const db = await getDb();
  const categories = await db.select().from(s.newsCategories).orderBy(s.newsCategories.name);
  const activeId = sp.category && categories.some((c) => c.id === sp.category) ? sp.category : null;

  const rows = await db
    .select({
      id: s.news.id,
      slug: s.news.slug,
      title: s.news.title,
      excerpt: s.news.excerpt,
      imageUrl: s.news.imageUrl,
      publishedAt: s.news.publishedAt,
      isFeatured: s.news.isFeatured,
      categoryName: s.newsCategories.name,
      categoryId: s.news.categoryId,
    })
    .from(s.news)
    .leftJoin(s.newsCategories, eq(s.news.categoryId, s.newsCategories.id))
    .where(and(eq(s.news.status, "PUBLISHED"), activeId ? eq(s.news.categoryId, activeId) : undefined))
    .orderBy(desc(s.news.isFeatured), desc(s.news.publishedAt));

  return (
    <>
      <PageHero
        eyebrow="Мэдээ ба зөвлөгөө"
        title={<>Сүүлийн мэдээ, <span className="text-gradient">хэрэгтэй зөвлөгөө</span></>}
        description="Сургалтын зарлал, элсэлтийн мэдээлэл, сурагч, эцэг эхчүүдэд хэрэгтэй практик зөвлөгөөг эндээс уншина уу."
        crumbs={[{ label: "Мэдээ" }]}
      />

      <section className="section bg-white">
        <div className="container-wide">
          {categories.length > 0 && (
            <div className="mb-9 flex flex-wrap gap-2">
              <Link
                href="/news"
                className={`rounded-full border px-4 py-2 text-[13px] font-semibold transition ${
                  !activeId ? "border-emerald-700 bg-brand-dark text-white" : "border-emerald-900/10 bg-white text-slate-600 hover:border-emerald-700/30 hover:text-emerald-800"
                }`}
              >
                Бүгд
              </Link>
              {categories.map((c) => (
                <Link
                  key={c.id}
                  href={`/news?category=${c.id}`}
                  className={`rounded-full border px-4 py-2 text-[13px] font-semibold transition ${
                    activeId === c.id ? "border-emerald-700 bg-brand-dark text-white" : "border-emerald-900/10 bg-white text-slate-600 hover:border-emerald-700/30 hover:text-emerald-800"
                  }`}
                >
                  {c.name}
                </Link>
              ))}
            </div>
          )}

          {rows.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-emerald-900/15 bg-brand-cream/50 px-6 py-14 text-center text-sm text-slate-500">
              Энэ ангилалд мэдээ байхгүй байна.
            </p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {rows.map((n) => (
                <article key={n.id} className="group flex flex-col overflow-hidden rounded-[28px] border border-emerald-950/[0.07] bg-brand-cream/50 transition duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-card">
                  <Link href={`/news/${n.slug}`} className="relative block h-52 overflow-hidden bg-emerald-950">
                    {n.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={n.imageUrl} alt={n.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-dark via-emerald-700 to-teal-600">
                        <BookOpen className="h-14 w-14 text-white/25" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-brand-deeper/45 via-transparent to-transparent" />
                    {n.categoryName && (
                      <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold text-brand-deeper shadow-sm backdrop-blur">
                        {n.categoryName}
                      </span>
                    )}
                  </Link>
                  <div className="flex flex-1 flex-col p-5 sm:p-6">
                    <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-slate-400">
                      <CalendarDays className="h-3.5 w-3.5" /> {formatDate(n.publishedAt)}
                    </p>
                    <h2 className="mt-2.5 font-display text-[20px] font-bold leading-snug text-brand-deeper">
                      <Link href={`/news/${n.slug}`} className="transition group-hover:text-emerald-700">{n.title}</Link>
                    </h2>
                    <p className="mt-2.5 line-clamp-3 flex-1 text-[13.5px] leading-relaxed text-slate-500">{n.excerpt}</p>
                    <Link href={`/news/${n.slug}`} className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-bold text-emerald-700">
                      Дэлгэрэнгүй <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
