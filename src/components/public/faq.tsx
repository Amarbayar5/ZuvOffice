"use client";

import * as Accordion from "@radix-ui/react-accordion";
import { Plus } from "lucide-react";

const FAQS = [
  {
    q: "Сургалтад хэрхэн бүртгүүлэх вэ?",
    a: "Цахим хуудсын «Бүртгүүлэх» хэсгээр хүсэлт илгээнэ үү. Манай ажилтан 1–2 ажлын өдрийн дотор утсаар холбогдож, сурагчийн түвшинд тохирсон бүлэг, хуваарь, төлбөрийн мэдээллийг өгнө. Хүсэлт илгээснээр бүртгэл автоматаар үүсэхгүй — захиргаа баталгаажуулсны дараа л сурагчийн бүртгэл идэвхждэг.",
  },
  {
    q: "Бүлгийн хэмжээ хэд байдаг вэ?",
    a: "Сургалтуудыг бага бүлгээр зохион байгуулдаг бөгөөд бүлгийн дээд хязгаар нь сургалтын төрлөөс хамаарч 10–14 сурагч байна. Ингэснээр багш сурагч бүрт анхаарал хандуулж, хүн бүр хичээлд идэвхтэй оролцох боломжтой болдог.",
  },
  {
    q: "Хичээлийн хуваарийг хаанаас харж болох вэ?",
    a: "Сургалтын хуудас бүр дээр товч хуваарь байршуулсан. Бүртгэл баталгаажсаны дараа сурагч, эцэг эх портал системээр дамжуулан долоо хоногийн бүрэн хуваарь, танхим, багшийн мэдээллийг харж, зарлалт, хуваарийн өөрчлөлтийг цаг тухайд нь мэдээлэл авдаг.",
  },
  {
    q: "Сургалтын төлбөрийг хэрхэн төлөх вэ?",
    a: "Сургалтын төлбөрийг бэлэн мөнгөөр эсвэл банкны шилжүүлгээр төлөх боломжтой. Төлбөр бүрийг захиргаа системд бүртгэж, сурагчийн дансанд үлдэгдэл, төлбөрийн түүх хадгалагдана. Онлайн төлбөрийн интеграцийг дараагийн шатанд нэмэхээр төлөвлөж байна.",
  },
  {
    q: "Хүүхэд тохирох бүлэгтээ орох эсэхийг яаж мэдэх вэ?",
    a: "Бүртгэлийн явцад багш сурагчийн түвшин, зорилгыг тодорхойлох богино ярилцлага эсвэл оношилгоо хийдэг. Үүний үндсэн дээр тохирох бүлэг, хөтөлбөрийг санал болгоно. Сурагчийн түвшин өөрчлөгдвөл бүлэг хооронд шилжих боломжтой.",
  },
  {
    q: "Хичээл тасалсан тохиолдолд яах вэ?",
    a: "Хичээл тасалдах, хоцрох тохиолдол бүрийг багш ирцийн бүртгэлд тэмдэглэж, шаардлагатай бол тайлбар бичнэ. Эцэг эх, сурагч порталаар ирцийн түүхээ харж болох бөгөөд удаа дараа тасалдсан тохиолдолд багш эцэг эхтэй холбогдож, нөхөх арга замыг хамтран төлөвлөнө.",
  },
];

export function FaqAccordion() {
  return (
    <Accordion.Root type="single" collapsible className="space-y-3">
      {FAQS.map((item, i) => (
        <Accordion.Item
          key={item.q}
          value={`item-${i}`}
          className="group overflow-hidden rounded-2xl border border-emerald-950/[0.07] bg-white shadow-[0_1px_2px_rgba(6,62,48,0.03)] transition data-[state=open]:border-emerald-700/20 data-[state=open]:shadow-soft"
        >
          <Accordion.Header>
            <Accordion.Trigger className="flex w-full items-center justify-between gap-4 px-5 py-4.5 text-left text-[15px] font-bold text-brand-deeper transition hover:text-emerald-700 sm:px-6 sm:py-5">
              <span className="flex items-center gap-3.5">
                <span className="font-display text-[12px] font-bold text-emerald-600/60">{String(i + 1).padStart(2, "0")}</span>
                {item.q}
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 transition-transform duration-300 group-data-[state=open]:rotate-45 group-data-[state=open]:bg-brand-dark group-data-[state=open]:text-white">
                <Plus className="h-4 w-4" />
              </span>
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
            <p className="px-5 pb-5 pl-[3.15rem] text-[14px] leading-[1.8] text-slate-600 sm:px-6 sm:pb-6 sm:pl-[3.9rem]">
              {item.a}
            </p>
          </Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}
