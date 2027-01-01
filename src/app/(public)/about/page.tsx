import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Lightbulb,
  Quote,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { getSettings, settingString } from "@/lib/settings";
import { SITE } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/public/page-hero";

export const metadata: Metadata = {
  title: "Бидний тухай",
  description: "ЗӨВ ОФФИС боловсролын төв 2023 оноос Цэцэрлэг суманд хүүхэд, залуусын боловсролын төлөө ажиллаж байна.",
};

const PILLARS = [
  {
    icon: Users,
    title: "Хүүхэд төвтэй сургалт",
    text: "Сурагч бүрийн хурд, сонирхол, зорилгыг эхлэл болгодог. Бага бүлгийн орчинд багш сурагч бүрийг анзаарч, хувь хүнд тохирсон дэмжлэг үзүүлдэг.",
  },
  {
    icon: Lightbulb,
    title: "Чанартай боловсрол",
    text: "Тодорхой зорилготой хөтөлбөр, тогтмол үнэлгээ, багшийн бодит сэтгэгдэл — суралцах үйл явц бүр хэмжигдэхүйц, утга учиртай байна.",
  },
  {
    icon: HeartHandshake,
    title: "Итгэлцсэн хамтын ажиллагаа",
    text: "Эцэг эх, багш, сурагч нэг чиглэлд ажиллаж, нээлттэй харилцаа, хариуцлагатай хандлагыг хамтдаа бэхжүүлдэг.",
  },
  {
    icon: Compass,
    title: "Тасралтгүй хөгжил",
    text: "Бид өөрсдөө ч суралцаж, хөтөлбөр, арга барилаа тогтмол сайжруулж, орчин үеийн дэлхийн боловсролын чиг хандлагыг нэвтрүүлэхийг эрмэлздэг.",
  },
];

const TIMELINE = [
  { year: "2023", title: "Эхлэл", text: "ЗӨВ ОФФИС боловсролын төв Цэцэрлэг суманд байгуулагдаж, анхны сургалтуудаа эхлүүлсэн." },
  { year: "2024", title: "Өргөжилт", text: "Хэлний сургалт, математик, ЭЕШ-ийн бэлтгэлийн чиглэлүүд нэмэгдэж, сурагчдын тоо өссөн." },
  { year: "2025", title: "Чиглэл", text: "Орчин үеийн ур чадварын сургалтуудыг хөтөлбөртөө нэвтрүүлсэн." },
  { year: "2026", title: "Нэгдсэн платформ", text: "Вэбсайт, админ удирдлага, багш, сурагчийн порталыг нэгдсэн системд нэгтгэсэн." },
];

export default async function AboutPage() {
  const settings = await getSettings();
  const slogan = settingString(settings, "org.slogan", SITE.slogan);

  return (
    <>
      <PageHero
        eyebrow="Бидний тухай"
        title={<>Хүүхэд, залуусын ирээдүйн төлөө <span className="text-gradient">хамтдаа</span></>}
        description="ЗӨВ ОФФИС боловсролын төв нь 2023 оноос Архангай аймгийн Цэцэрлэг суманд үйл ажиллагаа явуулж, хүүхэд, залуусын боловсрол, хувь хүний хөгжилд хувь нэмэр оруулахыг зорьж байна."
        crumbs={[{ label: "Бидний тухай" }]}
      />

      <section className="section bg-white">
        <div className="container-wide grid items-center gap-12 lg:grid-cols-2">
          <div className="relative">
            <div className="absolute -inset-5 rounded-[42px] bg-gradient-to-br from-brand-mint/70 to-brand-lime/30 blur-2xl" />
            <div className="relative overflow-hidden rounded-[30px] border border-emerald-950/[0.06] bg-brand-deeper p-2 shadow-float">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/cover.jpg" alt="ЗӨВ ОФФИС-ийн хичээлийн орчин" className="aspect-[4/3] w-full rounded-[24px] object-cover" />
            </div>
            <div className="absolute -bottom-6 right-6 hidden rounded-2xl border border-emerald-950/[0.06] bg-white px-5 py-4 shadow-float sm:block">
              <p className="font-display text-[30px] font-extrabold leading-none text-brand-deeper">2023</p>
              <p className="mt-1.5 text-[12px] font-medium text-slate-500">Байгуулагдсан он</p>
            </div>
          </div>

          <div>
            <p className="eyebrow">Манай түүх</p>
            <h2 className="mt-4 font-display text-[30px] font-extrabold leading-[1.15] tracking-tight text-brand-deeper sm:text-[38px]">
              Нэг жижиг ангиас эхэлсэн <span className="text-gradient">том зорилго</span>
            </h2>
            <div className="mt-5 space-y-4 text-[15px] leading-[1.85] text-slate-600">
              <p>
                ЗӨВ ОФФИС боловсролын төв нь «{slogan}» гэсэн итгэл үнэмшилд тулгуурлан байгуулагдсан. Бидний
                хувьд боловсрол бол зөвхөн шалгалтын дүн биш — хүүхэд бүр өөрийн чадварт итгэж, сурах дуртай
                болж, ирээдүйнхээ зөв сонголтыг өөрөө хийх чадвартай болох үйл явц юм.
              </p>
              <p>
                Тиймээс бид бага бүлгийн сургалтыг эрхэмлэдэг. Багш сурагч бүрийн хурд, сонирхлыг анзаарч,
                хичээлийг тэдний түвшинд тохируулан заах боломжтой орчинг бүрдүүлдэг. Эцэг эхтэй нээлттэй
                харилцаж, сурагчийн ахицыг хамтдаа хянадаг.
              </p>
            </div>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {[
                "Бага бүлгийн сургалт",
                "Туршлагатай, мэргэшсэн багш нар",
                "Хувь хүнд тохирсон хөтөлбөр",
                "Нэгдсэн цахим портал систем",
              ].map((t) => (
                <span key={t} className="flex items-center gap-2.5 rounded-xl bg-brand-cream px-3.5 py-3 text-[13.5px] font-medium text-slate-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> {t}
                </span>
              ))}
            </div>
            <Link href="/courses" className="mt-8 inline-block">
              <Button size="lg">Сургалтууд үзэх <ArrowRight className="h-4 w-4" /></Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="section bg-brand-cream">
        <div className="container-wide">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow justify-center">Эрхэмлэдэг зүйлс</p>
            <h2 className="mt-4 font-display text-[30px] font-extrabold leading-[1.15] tracking-tight text-brand-deeper sm:text-[38px]">
              Бидний үнэт зүйлс ба <span className="text-gradient">баримталдаг зарчим</span>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-slate-500">
              Өдөр тутмын ажил, шийдвэр бүрийн үндэс болдог дөрвөн зарчим.
            </p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map((p, i) => (
              <div key={p.title} className="group rounded-[26px] border border-emerald-950/[0.06] bg-white p-6 shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-card">
                <div className="flex items-start justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-deeper text-brand-lime">
                    <p.icon className="h-5.5 w-5.5" />
                  </span>
                  <span className="font-display text-[13px] font-bold text-emerald-900/15">0{i + 1}</span>
                </div>
                <h3 className="mt-5 font-display text-[18px] font-bold text-brand-deeper">{p.title}</h3>
                <p className="mt-2.5 text-[13.5px] leading-[1.75] text-slate-500">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section bg-white">
        <div className="container-wide">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow">Аяны зам</p>
              <h2 className="mt-4 font-display text-[30px] font-extrabold leading-[1.15] tracking-tight text-brand-deeper sm:text-[38px]">
                Жил бүрийн <span className="text-gradient">өсөлт, шинэчлэл</span>
              </h2>
            </div>
            <p className="max-w-sm text-[14px] leading-relaxed text-slate-500">
              Байгуулагдсан цагаасаа хойш хөтөлбөр, орчин, технологийн хувьд тасралтгүй хөгжиж ирсэн.
            </p>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {TIMELINE.map((t, i) => (
              <div key={t.year} className={`relative rounded-[26px] p-6 ${i === 3 ? "bg-brand-deeper text-white" : "border border-emerald-950/[0.07] bg-brand-cream/60"}`}>
                <span className={`inline-flex items-center rounded-full px-3 py-1 font-display text-[13px] font-extrabold ${i === 3 ? "bg-brand-lime text-brand-deeper" : "bg-white text-emerald-700 shadow-soft"}`}>
                  {t.year}
                </span>
                <h3 className={`mt-5 font-display text-[18px] font-bold ${i === 3 ? "text-white" : "text-brand-deeper"}`}>{t.title}</h3>
                <p className={`mt-2 text-[13.5px] leading-[1.75] ${i === 3 ? "text-emerald-50/70" : "text-slate-500"}`}>{t.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="pb-20 md:pb-24">
        <div className="container-wide">
          <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-br from-brand-dark via-[#0A5441] to-[#04281F] px-6 py-12 text-white shadow-float sm:px-10 md:px-14">
            <div className="pattern-dots-light pointer-events-none absolute inset-0 opacity-25" />
            <div className="relative grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
              <div>
                <Quote className="h-8 w-8 text-brand-lime" />
                <h2 className="mt-4 font-display text-[28px] font-extrabold leading-[1.2] text-white sm:text-[34px]">
                  «{slogan}»
                </h2>
                <p className="mt-4 max-w-xl text-[14.5px] leading-relaxed text-emerald-50/70">
                  Энэ бол бидний уриа төдийгүй өдөр тутмын ажлынхаа хэмжүүр. Сурагч, эцэг эх, багш, ажилтан
                  бүр нэг зорилгод нэгдэж, хүүхэд бүрийн ирээдүйн төлөө хамтдаа хичээж байна.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { icon: Award, label: "2023 оноос", sub: "Цэцэрлэг суманд" },
                  { icon: BookOpen, label: "Олон чиглэл", sub: "Хэл, математик, технологи" },
                  { icon: Target, label: "Тодорхой зорилго", sub: "Хүүхэд, залуусын ирээдүйн төлөө хамтдаа хичээцгээе." },
                  { icon: Sparkles, label: "Орчин үеийн орчин", sub: "Нэгдсэн портал систем" },
                ].map((b) => (
                  <div key={b.label} className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur">
                    <b.icon className="mb-3 h-5 w-5 text-brand-lime" />
                    <p className="text-[14px] font-bold text-white">{b.label}</p>
                    <p className="mt-0.5 text-[12px] text-emerald-50/60">{b.sub}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
