import type { Metadata } from "next";
import { PageHero } from "@/components/public/page-hero";

export const metadata: Metadata = {
  title: "Cookie бодлого",
  description: "ЗӨВ ОФФИС вэбсайт болон портал системийн cookie ашиглалтын бодлого.",
};

const ROWS = [
  { name: "zuv_session", purpose: "Нэвтэрсэн хэрэглэгчийн сессийг хадгалах (шаардлагатай)", duration: "12 цаг", type: "Шаардлагатай" },
  { name: "zuv_2fa_pending", purpose: "2 шатлалт баталгаажуулалтын хүлээгдэж буй төлөв", duration: "10 минут", type: "Шаардлагатай" },
  { name: "zuv_2fa_enroll", purpose: "2FA анхны тохиргооны төлөв", duration: "15 минут", type: "Шаардлагатай" },
  { name: "zuv_anon", purpose: "Зөвшөөрлийн бүртгэлд аноним түлхүүр үүсгэх", duration: "1 жил", type: "Шаардлагатай" },
  { name: "zuv_cookie_consent_v1 (localStorage)", purpose: "Cookie зөвшөөрлийн сонголтыг хадгалах", duration: "Браузер устгах хүртэл", type: "Шаардлагатай" },
];

export default function CookiesPage() {
  return (
    <>
      <PageHero
        eyebrow="Хууль эрх зүй"
        title="Cookie бодлого"
        description="Энэхүү бодлого нь ЗӨВ ОФФИС-ийн вэбсайт болон сургалтын портал системд cookie болон түүнтэй адил технологийг хэрхэн ашигладаг талаар тайлбарлана. Сүүлд шинэчлэгдсэн: 2026 оны 1-р сар."
        crumbs={[{ label: "Cookie бодлого" }]}
      />
      <section className="section bg-white !pt-12">
        <div className="container-wide max-w-4xl space-y-8 text-[14.5px] leading-[1.9] text-slate-600">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[13px] leading-relaxed text-amber-900">
            <strong>Анхаар:</strong> Энэхүү баримт бичиг нь мэдээллийн зорилготой бөгөөд хууль зүйн зөвлөгөө биш юм.
          </div>

          <div>
            <h2 className="font-display text-[22px] font-extrabold text-brand-deeper">Cookie гэж юу вэ?</h2>
            <p className="mt-3">
              Cookie нь таны вэб хөтөч дээр хадгалагддаг жижиг текстийн файл бөгөөд вэбсайт таныг санаж, нэвтрэлт, хэлний тохиргоо, аюулгүй байдлыг хангахад тусалдаг. Бид шаардлагатай cookie-г системийн үндсэн ажиллагааг хангах зорилгоор ашигладаг.
            </p>
          </div>

          <div>
            <h2 className="font-display text-[22px] font-extrabold text-brand-deeper">Бидний ашигладаг cookie</h2>
            <div className="table-shell mt-4">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Нэр</th>
                    <th>Зорилго</th>
                    <th>Хугацаа</th>
                    <th>Төрөл</th>
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((r) => (
                    <tr key={r.name}>
                      <td className="font-mono text-[12px] font-semibold text-brand-deeper">{r.name}</td>
                      <td className="min-w-[220px]">{r.purpose}</td>
                      <td className="whitespace-nowrap">{r.duration}</td>
                      <td><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">{r.type}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h2 className="font-display text-[22px] font-extrabold text-brand-deeper">Гуравдагч этгээдийн үйлчилгээ</h2>
            <p className="mt-3">
              Бид холбоо барих хуудас болон нүүр хуудсанд Google Maps газрын зургийг суулгасан (embed) хэлбэрээр ашигладаг. Энэ үед Google өөрийн cookie болон бодлогыг хэрэглэж болно. Бид ямар нэгэн зар сурталчилгааны гуравдагч этгээдийн tracker одоогоор ашиглаагүй байна.
            </p>
          </div>

          <div>
            <h2 className="font-display text-[22px] font-extrabold text-brand-deeper">Зөвшөөрөл ба тохиргоо</h2>
            <p className="mt-3">
              Сайтад анх ороход доод хэсэгт гарч ирэх мэдэгдлээс cookie-ийн сонголтоо хийх боломжтой. Шаардлагатай cookie-гүйгээр нэвтрэх, портал систем ажиллах боломжгүй тул тэдгээрийг идэвхгүй болгох боломжгүй. Та хөтчийнхөө тохиргооноос cookie-г устгаж, хааж болно — гэхдээ энэ тохиолдолд системд нэвтрэх боломжгүй болно.
            </p>
          </div>

          <div>
            <h2 className="font-display text-[22px] font-extrabold text-brand-deeper">Холбоо барих</h2>
            <p className="mt-3">
              Cookie-ийн талаар асуулт байвал zuvoffice@gmail.com эсвэл 8806 2134 дугаараар холбогдоно уу.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
