"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarCheck2, CheckCircle2, GraduationCap, Phone, ShieldCheck } from "lucide-react";
import { submitApplicationAction } from "@/app/actions/public";
import { FormFeedback, useActionToast } from "@/components/ui/action-feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";

const GRADES = [
  "1-р анги", "2-р анги", "3-р анги", "4-р анги", "5-р анги", "6-р анги",
  "7-р анги", "8-р анги", "9-р анги", "10-р анги", "11-р анги", "12-р анги",
  "Төгссөн / бусад",
];

export function ApplyForm({
  courses,
  defaultCourseId,
  phone,
}: {
  courses: { id: string; title: string; category: string }[];
  defaultCourseId?: string;
  phone: string;
}) {
  const [state, action] = useActionState<ActionState, FormData>(submitApplicationAction, null);
  useActionToast(state);
  const applicationCode = state?.ok && typeof state.data?.applicationCode === "string" ? state.data.applicationCode : null;

  if (state?.ok) {
    return (
      <div className="rounded-[28px] border border-emerald-200 bg-white p-7 text-center shadow-card sm:p-10">
        <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-[24px] bg-emerald-50 text-emerald-700">
          <CheckCircle2 className="h-10 w-10" />
        </div>
        <p className="eyebrow justify-center">Хүсэлт хүлээн авлаа</p>
        <h2 className="mt-3 font-display text-[28px] font-extrabold leading-tight text-brand-deeper sm:text-[32px]">
          Баярлалаа! Хүсэлт тань бүртгэгдлээ.
        </h2>
        <p className="mx-auto mt-3 max-w-md text-[14.5px] leading-relaxed text-slate-500">
          Манай ажилтан 1–2 ажлын өдрийн дотор таны заасан дугаараар холбогдож, бүлгийн хуваарь болон
          дараагийн алхмуудын талаар мэдээлнэ.
        </p>
        {applicationCode && (
          <div className="mx-auto mt-5 inline-flex items-center gap-2 rounded-full border border-dashed border-emerald-300 bg-emerald-50/70 px-4 py-2 text-sm">
            <span className="text-slate-500">Хүсэлтийн дугаар:</span>
            <span className="font-mono font-bold text-emerald-800">{applicationCode}</span>
          </div>
        )}
        <div className="mx-auto mt-7 grid max-w-lg gap-3 text-left sm:grid-cols-3">
          {[
            { icon: Phone, title: "Холбогдох", text: "Ажилтан тантай утсаар холбогдоно." },
            { icon: CalendarCheck2, title: "Түвшин тогтоох", text: "Тохирох бүлгээ хамтран сонгоно." },
            { icon: GraduationCap, title: "Хичээл эхлэх", text: "Бүртгэл баталгаажиж, хичээл эхэлнэ." },
          ].map((s) => (
            <div key={s.title} className="rounded-2xl bg-slate-50 p-3.5">
              <s.icon className="mb-2 h-4 w-4 text-emerald-700" />
              <p className="text-[13px] font-bold text-slate-800">{s.title}</p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-slate-500">{s.text}</p>
            </div>
          ))}
        </div>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/" className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-dark px-5 text-sm font-semibold text-white hover:bg-brand-deeper">
            Нүүр хуудас <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/courses" className="inline-flex h-11 items-center gap-2 rounded-xl border border-emerald-900/15 px-5 text-sm font-semibold text-brand-deeper hover:bg-emerald-50">
            Бусад сургалт үзэх
          </Link>
        </div>
        <p className="mt-5 text-xs text-slate-400">Асуулт гарвал {phone} дугаараар холбогдоно уу.</p>
      </div>
    );
  }

  return (
    <form action={action} className="rounded-[28px] border border-emerald-950/[0.07] bg-white p-6 shadow-card sm:p-8" noValidate>
      <div className="mb-6 flex items-start gap-3 rounded-2xl bg-emerald-50/70 px-4 py-3.5 text-[13px] leading-relaxed text-emerald-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <p>
          Хүсэлт илгээх нь сурагчийн бүртгэлийг автоматаар үүсгэхгүй. Захиргаа холбогдож, бүртгэлийг
          баталгаажуулсны дараа л системд нэвтрэх эрх олгогдоно.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Сурагчийн овог, нэр" htmlFor="a-name" required error={state?.fieldErrors?.studentFullName} className="sm:col-span-2">
          <Input id="a-name" name="studentFullName" placeholder="Жишээ: Батбаяр Тэмүүлэн" autoComplete="off" required />
        </Field>
        <Field label="Төрсөн огноо" htmlFor="a-dob" required error={state?.fieldErrors?.dateOfBirth}>
          <Input id="a-dob" name="dateOfBirth" type="date" max={new Date().toISOString().slice(0, 10)} required />
        </Field>
        <Field label="Суралцаж буй анги" htmlFor="a-grade" required error={state?.fieldErrors?.grade}>
          <Select id="a-grade" name="grade" defaultValue="" required>
            <option value="" disabled>Ангиа сонгоно уу</option>
            {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
          </Select>
        </Field>
        <Field label="Эцэг эх / асран хамгаалагчийн нэр" htmlFor="a-guardian" required error={state?.fieldErrors?.guardianName} className="sm:col-span-2">
          <Input id="a-guardian" name="guardianName" placeholder="Овог Нэр" autoComplete="off" required />
        </Field>
        <Field label="Холбоо барих утас" htmlFor="a-phone" required error={state?.fieldErrors?.guardianPhone}>
          <Input id="a-phone" name="guardianPhone" placeholder="8800 0000" inputMode="tel" autoComplete="tel" required />
        </Field>
        <Field label="Имэйл (заавал биш)" htmlFor="a-email" error={state?.fieldErrors?.email}>
          <Input id="a-email" name="email" type="email" placeholder="name@example.com" autoComplete="email" />
        </Field>
        <Field label="Сонирхож буй сургалт" htmlFor="a-course" error={state?.fieldErrors?.courseId} className="sm:col-span-2">
          <Select id="a-course" name="courseId" defaultValue={defaultCourseId ?? ""}>
            <option value="">Сургалтаа сонгоогүй / зөвлөгөө авахыг хүсэж байна</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.title} — {c.category}</option>
            ))}
          </Select>
        </Field>
        <Field label="Нэмэлт мэдээлэл" htmlFor="a-message" error={state?.fieldErrors?.message} className="sm:col-span-2">
          <Textarea
            id="a-message"
            name="message"
            rows={4}
            placeholder="Хүүхдийн сурах зорилго, өмнөх туршлага, цаг тохирлын хүсэлт гэх мэт..."
          />
        </Field>
      </div>

      <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="a-website">Вэбсайт</label>
        <input id="a-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
        <label className="flex cursor-pointer items-start gap-3 text-[13px] leading-relaxed text-slate-600">
          <input type="checkbox" name="privacyConsent" required className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-700" />
          <span>
            Би{" "}
            <Link href="/privacy" className="font-semibold text-emerald-700 underline underline-offset-2" target="_blank">
              Нууцлалын бодлого
            </Link>
            -той танилцаж, сурагчийн хувийн мэдээллийг бүртгэл, холбоо барих зорилгоор боловсруулахыг
            зөвшөөрч байна. <span className="text-rose-500">*</span>
          </span>
        </label>
        {state?.fieldErrors?.privacyConsent && (
          <p className="mt-1.5 text-xs font-medium text-rose-600">{state.fieldErrors.privacyConsent}</p>
        )}
      </div>

      {state && !state.ok && <div className="mt-4"><FormFeedback state={state} /></div>}

      <div className="mt-6 flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-center text-[12px] text-slate-400 sm:text-left">
          <span className="text-rose-500">*</span> тэмдэгтэй талбарууд заавал бөглөнө.
        </p>
        <SubmitButton size="lg" pendingText="Хүсэлт илгээж байна..." className="sm:min-w-[220px]">
          Хүсэлт илгээх <ArrowRight className="h-4 w-4" />
        </SubmitButton>
      </div>
    </form>
  );
}
