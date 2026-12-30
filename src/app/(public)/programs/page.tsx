import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, Check, Compass, Languages, Sigma, Target, Users } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Хөтөлбөрүүд",
  description: "ЗӨВ ОФФИС боловсролын төвийн сургалтын хөтөлбөрүүд: хэлний сургалт, математик, программчлал, ЭЕШ-ийн бэлтгэл, бага насны хөгжил.",
};

const PROGRAMS = [
  {
    icon: Languages,
    color: "from-[#063E30] to-[#1E9A78]",
    title: "Хэлний сургалт",
    tagline: "Англи хэл · Ярианы клуб · IELTS",
    desc: "Дуудлага, дүрэм, үгсийн сангаас эхлээд чөлөөт яриа, бичгийн чадвар хүртэл шат дараатай хөтөлбөр. Ярианы клубт бага бүлгээр оролцож, өдөр тутмын харилцаанд итгэлтэй болно.",
    points: ["Түвшин тогтоох тестээр бүлэгт хуваана", "Долоо хоног бүр ярианы дадлага", "Бичгийн даалгаврын шалгалт, засвар", "IELTS-ийн бүтэц, стратеги"],
    audience: "5-12-р анги, насанд хүрэгчид",
  },
  {
    icon: Sigma,
    color: "from-[#0A3F34] to-[#3FA584]",
    title: "Математик",
    tagline: "Гүнзгийрүүлсэн · Олимпиад · Логик",
    desc: "Суурь ойлголтыг баттай эзэмшүүлэхээс гадна асуудлыг задлан шинжлэх, логикоор бодох чадварыг хөгжүүлнэ. Сургуулийн хичээлээс гүнзгийрүүлсэн бодлогоор дадлага хийнэ.",
    points: ["Алгебр, геометрийн суурь бэхжүүлэлт", "Бодлогын шийдвэрлэх арга барил", "Олимпиадын бэлтгэл", "Долоо хоног тутмын сорил"],
    audience: "4-12-р анги",
  },
  {
    icon: Target,
    color: "from-[#073B2E] to-[#5FA86A]",
    title: "ЭЕШ-ийн бэлтгэл",
    tagline: "Математик · Англи хэл · Монгол хэл",
    desc: "ЭЕШ-ийн шалгалтын бүтэц, оноо өгөх зарчимд суурилсан системтэй бэлтгэл. Сэдэв бүрийг давтаж, загвар шалгалтаар цагийн менежмент, алдаа засах дадлыг суулгана.",
    points: ["Сэдэвчилсэн давтлага, хураангуй", "Загвар шалгалт, онооны шинжилгээ", "Хугацааны менежмент, стратеги", "Хувь хүний сул талыг нөхөх төлөвлөгөө"],
    audience: "11-12-р анги, төгсөгчид",
  },
  {
    icon: BookOpen,
    color: "from-[#032B21] to-[#0F766E]",
    title: "Программчлал ба технологи",
    tagline: "Python · Веб хөгжүүлэлт · Логик сэтгэлгээ",
    desc: "Код бичихээс эхлээд жижиг төсөл бүтээх хүртэлх практик сургалт. Сурагчид алгоритм, өгөгдлийн бүтэц, вэб хуудас хөгжүүлэх үндсийг тоглоомжуулсан даалгавраар сурна.",
    points: ["Python-оор эхлэх програмчлал", "HTML, CSS, JavaScript үндэс", "Жижиг төслийн ажил", "Логик, алгоритм сэтгэлгээ"],
    audience: "6-12-р анги",
  },
  {
    icon: Compass,
    color: "from-[#1F3D34] to-[#7FA893]",
    title: "Бага насны хөгжил",
    tagline: "Унших · Бичих · Тоолох · Харилцаа",
    desc: "Бага ангийн сурагчдын сурах дур сонирхлыг төрүүлэх, анхаарлыг төвлөрүүлэх дасгал, тоглоомжуулсан даалгавраар суурь чадварыг бэхжүүлнэ.",
    points: ["Унших хурд, ойлголт", "Бичгийн дадал, цэвэр бичиг", "Тоолох, логик дасгал", "Бүлгээр ажиллах чадвар"],
    audience: "1-5-р анги",
  },
];

export default function ProgramsPage() {
  return (
    <>
      <PageHero
        eyebrow="Сургалтын хөтөлбөрүүд"
        title={<>Цогц хөтөлбөр, <span className="text-gradient">тодорхой замнал</span></>}
        description="Хөтөлбөр бүр сурагчийн нас, түвшин, зорилгод тохируулан боловсруулагдсан. Суурь чадвараас эхлээд шалгалт, төсөл хүртэлх замналыг алхам алхмаар туулна."
        crumbs={[{ label: "Хөтөлбөрүүд" }]}
      />

      <section className="section bg-white">
        <div className="container-wide space-y-6">
          {PROGRAMS.map((p, i) => (
            <article key={p.title} className={`grid gap-6 overflow-hidden rounded-[30px] border border-emerald-950/[0.07] bg-brand-cream/50 p-6 sm:p-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center ${i % 2 === 1 ? "lg:[&>*:first-child]:order-2" : ""}`}>
              <div className={`relative overflow-hidden rounded-[26px] bg-gradient-to-br ${p.color} p-7 text-white`}>
                <div className="pattern-dots-light absolute inset-0 opacity-30" />
                <div className="absolute -right-10 -top-12 h-44 w-44 rounded-full border border-white/10" />
                <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
                  <p.icon className="h-7 w-7 text-brand-lime" />
                </span>
                <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-mint">Хөтөлбөр 0{i + 1}</p>
                <h2 className="mt-2 font-display text-[26px] font-extrabold leading-tight text-white sm:text-[30px]">{p.title}</h2>
                <p className="mt-2 text-[13px] font-medium text-emerald-50/70">{p.tagline}</p>
                <p className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11.5px] font-semibold text-white ring-1 ring-white/15">
                  <Users className="h-3.5 w-3.5 text-brand-lime" /> {p.audience}
                </p>
              </div>
              <div>
                <p className="text-[15px] leading-[1.85] text-slate-600">{p.desc}</p>
                <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
                  {p.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2.5 text-[13.5px] leading-snug text-slate-700">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                      {pt}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/courses">
                    <Button size="sm">Холбогдох сургалтууд <ArrowRight className="h-3.5 w-3.5" /></Button>
                  </Link>
                  <Link href="/apply">
                    <Button variant="outline" size="sm">Бүртгүүлэх <ArrowUpRight className="h-3.5 w-3.5" /></Button>
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="pb-20 md:pb-24">
        <div className="container-wide">
          <div className="relative overflow-hidden rounded-[34px] bg-gradient-to-br from-brand-dark via-[#0A5441] to-[#04281F] px-6 py-12 text-white sm:px-10">
            <div className="pattern-dots-light pointer-events-none absolute inset-0 opacity-25" />
            <div className="relative max-w-2xl">
              <p className="eyebrow-light">Асуулт байна уу?</p>
              <h2 className="mt-4 font-display text-[28px] font-extrabold leading-tight text-white sm:text-[34px]">
                Аль хөтөлбөр танай хүүхдэд тохирохыг хамтдаа тодорхойлцгооё.
              </h2>
              <p className="mt-3 text-[14.5px] leading-relaxed text-emerald-50/70">
                Бүртгэлийн хүсэлтээ үлдээгээрэй — манай багш тантай холбогдож, түвшин тогтоож, тохирсон хөтөлбөрийг санал болгоно.
              </p>
              <Link href="/apply" className="mt-7 inline-flex h-12 items-center gap-2 rounded-2xl bg-brand-lime px-6 text-[15px] font-bold text-brand-deeper hover:bg-[#c9e75b]">
                Бүртгүүлэх <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
