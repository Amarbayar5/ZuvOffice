import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq, isNull } from "drizzle-orm";
import { CheckCircle2, Phone, ShieldCheck } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { getSettings, settingString } from "@/lib/settings";
import { SITE } from "@/lib/constants";
import { PageHero } from "@/components/public/page-hero";
import { ApplyForm } from "@/components/public/apply-form";

export const metadata: Metadata = {
  title: "Сургалтад бүртгүүлэх",
  description: "ЗӨВ ОФФИС боловсролын төвийн сургалтад цахимаар бүртгүүлэх хүсэлт илгээх маягт.",
};

export default async function ApplyPage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string }>;
}) {
  const sp = await searchParams;
  const db = await getDb();
  const settings = await getSettings();
  const phone = settingString(settings, "contact.phone", SITE.phone);

  const courses = await db
    .select({ id: s.courses.id, title: s.courses.title, category: s.courses.category, slug: s.courses.slug })
    .from(s.courses)
    .where(and(eq(s.courses.status, "PUBLISHED"), isNull(s.courses.deletedAt)))
    .orderBy(asc(s.courses.createdAt));
  const defaultCourse = sp.course ? courses.find((c) => c.slug === sp.course) : undefined;

  return (
    <>
      <PageHero
        eyebrow="Бүртгэл"
        title={<>Сургалтад <span className="text-gradient">бүртгүүлэх</span></>}
        description="Доорх маягтыг бөглөж хүсэлтээ илгээгээрэй. Манай ажилтан 1–2 ажлын өдрийн дотор тантай холбогдож, бүлэг, хуваарь, төлбөрийн мэдээллийг өгнө."
        crumbs={[{ label: "Бүртгүүлэх" }]}
      />

      <section className="section bg-white !pt-12">
        <div className="container-wide grid gap-10 lg:grid-cols-[0.72fr_1.28fr]">
          <aside className="space-y-5">
            <div className="rounded-[28px] bg-brand-deeper p-6 text-white">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-mint">Бүртгэлийн алхмууд</p>
              <ol className="mt-5 space-y-5">
                {[
                  { n: "1", title: "Хүсэлт илгээх", text: "Доорх маягтыг бөглөнө. 2 минутын дотор." },
                  { n: "2", title: "Холбогдох", text: "Ажилтан утсаар холбогдож, асуултанд хариулна." },
                  { n: "3", title: "Түвшин тогтоох", text: "Тохирсон бүлэг, хуваарийг хамт сонгоно." },
                  { n: "4", title: "Хичээл эхлэх", text: "Бүртгэл баталгаажиж, порталын эрх нээгдэнэ." },
                ].map((st) => (
                  <li key={st.n} className="flex gap-3.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-lime font-display text-[13px] font-extrabold text-brand-deeper">
                      {st.n}
                    </span>
                    <div>
                      <p className="text-[14px] font-bold text-white">{st.title}</p>
                      <p className="mt-0.5 text-[12.5px] leading-relaxed text-emerald-50/65">{st.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-[28px] border border-emerald-950/[0.07] bg-brand-cream/60 p-6">
              <p className="text-[13px] font-bold text-brand-deeper">Ямар нэг асуулт байна уу?</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
                Маягт бөглөхөд хүндрэлтэй байвал бидэнтэй шууд холбогдоорой.
              </p>
              <a href={SITE.phoneHref} className="mt-4 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-soft transition hover:shadow-card">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Phone className="h-4 w-4" /></span>
                <span>
                  <span className="block text-[11px] text-slate-400">Утсаар</span>
                  <span className="block text-[15px] font-extrabold text-brand-deeper">{phone}</span>
                </span>
              </a>
              <p className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed text-slate-500">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                Таны мэдээллийг зөвхөн бүртгэлийн зорилгоор ашиглана.{" "}
                <Link href="/privacy" className="font-semibold text-emerald-700 underline-offset-2 hover:underline">Нууцлалын бодлого</Link>
              </p>
            </div>
          </aside>

          <div>
            <ApplyForm courses={courses.map((c) => ({ id: c.id, title: c.title, category: c.category }))} defaultCourseId={defaultCourse?.id} phone={phone} />
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {["Хүсэлт үнэгүй", "2 минутын дотор", "Хариу 1–2 ажлын өдөрт"].map((t) => (
                <span key={t} className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-cream px-3 py-2.5 text-center text-[12.5px] font-semibold text-slate-600">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
