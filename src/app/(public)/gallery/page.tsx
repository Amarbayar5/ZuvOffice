import type { Metadata } from "next";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { PageHero } from "@/components/public/page-hero";
import { GalleryGrid } from "@/components/public/gallery-grid";

export const metadata: Metadata = {
  title: "Зургийн цомог",
  description: "ЗӨВ ОФФИС боловсролын төвийн суралцах орчин, хичээл, үйл ажиллагааны зургийн цомог.",
};

export default async function GalleryPage() {
  const db = await getDb();
  const rows = await db
    .select()
    .from(s.galleryItems)
    .where(eq(s.galleryItems.isPublished, true))
    .orderBy(asc(s.galleryItems.sortOrder), desc(s.galleryItems.createdAt));

  return (
    <>
      <PageHero
        eyebrow="Зургийн цомог"
        title={<>Суралцах орчин, <span className="text-gradient">мөчүүд</span></>}
        description="ЗӨВ ОФФИС боловсролын төвийн орчин, хичээлийн үйл явц, сурагчдын идэвхтэй оролцооны мөчүүдээс."
        crumbs={[{ label: "Цомог" }]}
      />
      <section className="section bg-white">
        <div className="container-wide">
          {rows.length > 0 ? (
            <GalleryGrid items={rows.map((g) => ({ id: g.id, title: g.title, description: g.description, imageUrl: g.imageUrl }))} />
          ) : (
            <p className="rounded-2xl border border-dashed border-emerald-900/15 bg-brand-cream/50 px-6 py-14 text-center text-sm text-slate-500">
              Зургууд удахгүй нэмэгдэнэ.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
