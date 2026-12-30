import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, ne } from "drizzle-orm";
import { ArrowLeft, ArrowUpRight, BookOpen, CalendarDays } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { formatDate } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const db = await getDb();
  const [row] = await db
    .select({ title: s.news.title, excerpt: s.news.excerpt, imageUrl: s.news.imageUrl })
    .from(s.news)
    .where(and(eq(s.news.slug, slug), eq(s.news.status, "PUBLISHED")))
    .limit(1);
  if (!row) return { title: "Мэдээ олдсонгүй" };
  return { title: row.title, description: row.excerpt, openGraph: { images: row.imageUrl ? [row.imageUrl] : undefined } };
}

export default async function NewsDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = await getDb();
  const [row] = await db
    .select({
      news: s.news,
      categoryName: s.newsCategories.name,
      authorFirst: s.users.firstName,
      authorLast: s.users.lastName,
    })
    .from(s.news)
    .leftJoin(s.newsCategories, eq(s.news.categoryId, s.newsCategories.id))
    .leftJoin(s.users, eq(s.news.authorId, s.users.id))
    .where(and(eq(s.news.slug, slug), eq(s.news.status, "PUBLISHED")))
    .limit(1);
  if (!row) notFound();
  const n = row.news;

  const related = await db
    .select({ id: s.news.id, slug: s.news.slug, title: s.news.title, imageUrl: s.news.imageUrl, publishedAt: s.news.publishedAt, excerpt: s.news.excerpt })
    .from(s.news)
    .where(and(eq(s.news.status, "PUBLISHED"), ne(s.news.id, n.id)))
    .orderBy(desc(s.news.publishedAt))
    .limit(2);

  const paragraphs = n.content.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  return (
    <article className="bg-white">
      <div className="container-wide max-w-4xl pb-12 pt-8">
        <Link href="/news" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-500 transition hover:text-emerald-700">
          <ArrowLeft className="h-4 w-4" /> Бүх мэдээ
        </Link>

        <div className="mt-7 flex flex-wrap items-center gap-2.5 text-[12px]">
          {row.categoryName && <span className="rounded-full bg-emerald-50 px-3 py-1.5 font-bold text-emerald-800">{row.categoryName}</span>}
          <span className="inline-flex items-center gap-1.5 text-slate-400"><CalendarDays className="h-3.5 w-3.5" /> {formatDate(n.publishedAt)}</span>
          {row.authorFirst && <span className="text-slate-400">· {row.authorLast} {row.authorFirst}</span>}
        </div>

        <h1 className="mt-5 font-display text-[34px] font-extrabold leading-[1.1] tracking-tight text-brand-deeper sm:text-[46px]">
          {n.title}
        </h1>
        <p className="mt-4 text-[17px] leading-relaxed text-slate-600">{n.excerpt}</p>
      </div>

      <div className="container-wide max-w-5xl">
        <div className="relative h-64 overflow-hidden rounded-[30px] bg-brand-deeper shadow-card sm:h-[400px]">
          {n.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={n.imageUrl} alt={n.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-dark via-emerald-700 to-teal-600">
              <BookOpen className="h-20 w-20 text-white/20" />
            </div>
          )}
        </div>
      </div>

      <div className="container-wide max-w-3xl pb-16 pt-10">
        <div className="rich-content text-[16px]">
          {paragraphs.map((p, i) => (
            <p key={i} className="mb-5 leading-[1.9] text-slate-700">{p}</p>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-[24px] bg-brand-cream px-6 py-5">
          <p className="text-[14px] font-semibold text-brand-deeper">Сургалтын талаар дэлгэрэнгүй мэдэхийг хүсэж байна уу?</p>
          <Link href="/apply" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-dark px-4 text-[13px] font-semibold text-white hover:bg-brand-deeper">
            Бүртгүүлэх <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {related.length > 0 && (
        <div className="border-t border-emerald-950/[0.06] bg-brand-cream py-14">
          <div className="container-wide">
            <h2 className="font-display text-[22px] font-extrabold text-brand-deeper">Бусад мэдээ</h2>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {related.map((r) => (
                <Link key={r.id} href={`/news/${r.slug}`} className="group flex gap-4 rounded-[22px] border border-emerald-950/[0.06] bg-white p-3.5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-card">
                  <div className="h-24 w-32 shrink-0 overflow-hidden rounded-2xl bg-brand-deeper">
                    {r.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.imageUrl} alt={r.title} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-dark to-emerald-600">
                        <BookOpen className="h-7 w-7 text-white/25" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 py-1">
                    <p className="text-[11.5px] text-slate-400">{formatDate(r.publishedAt, { year: false })}</p>
                    <h3 className="mt-1 line-clamp-2 font-display text-[15.5px] font-bold leading-snug text-brand-deeper group-hover:text-emerald-700">{r.title}</h3>
                    <p className="mt-1 line-clamp-1 text-[12.5px] text-slate-500">{r.excerpt}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
