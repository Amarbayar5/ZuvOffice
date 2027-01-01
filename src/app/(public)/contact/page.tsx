import type { Metadata } from "next";
import { Clock, Facebook, Mail, MapPin, Phone } from "lucide-react";
import { getSettings, settingString } from "@/lib/settings";
import { SITE } from "@/lib/constants";
import { PageHero } from "@/components/public/page-hero";
import { ContactForm } from "@/components/public/contact-form";

export const metadata: Metadata = {
  title: "Холбоо барих",
  description: "ЗӨВ ОФФИС боловсролын төвтэй холбогдох: утас 8806 2134, имэйл zuvoffice@gmail.com, Цэцэрлэг сум, Архангай аймаг.",
};

export default async function ContactPage() {
  const settings = await getSettings();
  const phone = settingString(settings, "contact.phone", SITE.phone);
  const email = settingString(settings, "contact.email", SITE.email);
  const address = settingString(settings, "contact.address", SITE.locationFull);
  const hours = settingString(settings, "contact.hours", "Даваа–Бямба: 09:00–19:00");
  const mapQuery = settingString(settings, "contact.mapQuery", "Tsetserleg, Arkhangai, Mongolia");

  return (
    <>
      <PageHero
        eyebrow="Холбоо барих"
        title={<>Асуулт байна уу? <span className="text-gradient">Холбогдоорой</span></>}
        description="Бүртгэл, сургалт, хуваарь, төлбөрийн талаарх асуултаа доорх сувгаар илгээгээрэй. Бид ажлын өдрүүдэд 1–2 ажлын өдрийн дотор хариу өгнө."
        crumbs={[{ label: "Холбоо барих" }]}
      />

      <section className="section bg-white">
        <div className="container-wide grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              {[
                { icon: Phone, label: "Утас", value: phone, href: SITE.phoneHref, sub: "Ажлын өдрүүдэд" },
                { icon: Mail, label: "Имэйл", value: email, href: `mailto:${email}`, sub: "24 цагийн дотор" },
                { icon: MapPin, label: "Хаяг", value: address, href: undefined, sub: "Цэцэрлэг сум" },
                { icon: Clock, label: "Ажиллах цаг", value: hours, href: undefined, sub: "Өөрчлөгдөж болно" },
              ].map((c) => {
                const inner = (
                  <>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                      <c.icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11.5px] font-medium text-slate-400">{c.label}</p>
                      <p className="mt-0.5 break-words text-[14px] font-bold leading-snug text-brand-deeper">{c.value}</p>
                      <p className="mt-1 text-[11.5px] text-slate-400">{c.sub}</p>
                    </div>
                  </>
                );
                return c.href ? (
                  <a key={c.label} href={c.href} className="flex items-start gap-3.5 rounded-2xl border border-emerald-950/[0.07] bg-brand-cream/50 p-4 transition hover:border-emerald-700/20 hover:bg-white hover:shadow-soft">
                    {inner}
                  </a>
                ) : (
                  <div key={c.label} className="flex items-start gap-3.5 rounded-2xl border border-emerald-950/[0.07] bg-brand-cream/50 p-4">
                    {inner}
                  </div>
                );
              })}
            </div>

            <a
              href={SITE.facebook}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3.5 flex items-center justify-between gap-3 rounded-2xl bg-[#1877F2] px-5 py-4 text-white transition hover:bg-[#0f66d6]"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15"><Facebook className="h-5 w-5" /></span>
                <span>
                  <span className="block text-[13.5px] font-bold">Facebook хуудас</span>
                  <span className="block text-[12px] text-white/75">ZUV Office Education Center</span>
                </span>
              </span>
              <span className="text-[12px] font-semibold">Дагах →</span>
            </a>

            <div className="mt-5 overflow-hidden rounded-[26px] border border-emerald-950/[0.07] bg-emerald-50 shadow-soft">
              <iframe
                title="ЗӨВ ОФФИС — газрын зураг"
                src={`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`}
                className="h-[300px] w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          </div>

          <div className="rounded-[30px] border border-emerald-950/[0.07] bg-brand-cream/50 p-6 shadow-soft sm:p-8">
            <p className="eyebrow">Мессеж илгээх</p>
            <h2 className="mt-3 font-display text-[26px] font-extrabold leading-tight text-brand-deeper sm:text-[30px]">
              Асуултаа бидэнд үлдээгээрэй
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-slate-500">
              Доорх маягтыг бөглөж илгээгээрэй. Бид таны заасан утас эсвэл имэйлээр эргэн холбогдох болно.
            </p>
            <div className="mt-6">
              <ContactForm />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
