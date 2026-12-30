import Link from "next/link";
import { eq } from "drizzle-orm";
import { Award, CalendarDays, CheckCircle2, GraduationCap, ShieldCheck, XCircle } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { Logo } from "@/components/brand/logo";
import { PrintButton } from "@/components/public/print-button";
import { formatDate } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = {
  title: "Сертификат баталгаажуулах",
  description: "ЗӨВ ОФФИС боловсролын төвөөс олгосон сертификатын эсэн мэнд байдлыг шалгана.",
};

export default async function VerifyCertificatePage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const code = decodeURIComponent(number).trim().toUpperCase().slice(0, 60);
  const db = await getDb();
  const rows = await db
    .select({
      number: s.certificates.certificateNumber,
      title: s.certificates.title,
      description: s.certificates.description,
      issuedAt: s.certificates.issuedAt,
      studentLast: s.users.lastName,
      studentFirst: s.users.firstName,
      studentCode: s.students.studentCode,
      courseTitle: s.courses.title,
    })
    .from(s.certificates)
    .innerJoin(s.students, eq(s.certificates.studentId, s.students.id))
    .innerJoin(s.users, eq(s.students.userId, s.users.id))
    .leftJoin(s.courses, eq(s.certificates.courseId, s.courses.id))
    .where(eq(s.certificates.certificateNumber, code))
    .limit(1);
  const cert = rows[0];

  return (
    <div className="min-h-screen bg-[#F4F7F6] px-4 py-10 sm:py-16 print:bg-white print:p-0">
      <div className="mx-auto max-w-2xl">
        {!cert ? (
          <div className="rounded-[28px] border border-rose-200 bg-white p-8 text-center shadow-soft sm:p-12">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <XCircle className="h-8 w-8" />
            </span>
            <h1 className="mt-5 font-display text-[24px] font-extrabold text-brand-deeper">Сертификат олдсонгүй</h1>
            <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-slate-500">
              <code className="rounded-lg bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">{code || "—"}</code> дугаартай сертификат бүртгэгдээгүй байна. Дугаараа зөв эсэхийг шалгаад дахин оролдоно уу, эсвэл <a href="tel:+97688062134" className="font-semibold text-emerald-700 hover:underline">8806 2134</a> дугаарт холбогдоно уу.
            </p>
            <Link href="/" className="mt-6 inline-flex h-10 items-center rounded-xl bg-brand-dark px-5 text-[13px] font-semibold text-white hover:bg-brand-deeper">Нүүр хуудас руу</Link>
          </div>
        ) : (
          <>
            <div className="overflow-hidden rounded-[28px] border border-emerald-900/10 bg-white shadow-soft print:rounded-none print:border-0 print:shadow-none">
              <div className="relative bg-brand-deeper px-8 py-8 text-white sm:px-12 sm:py-10 print:bg-white print:px-0 print:text-brand-deeper">
                <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-lime/15 blur-2xl print:hidden" />
                <div className="relative flex flex-wrap items-center justify-between gap-4">
                  <span className="inline-flex items-center rounded-2xl bg-white px-3.5 py-2">
                    <Logo href={null} className="h-10" />
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-lime/30 bg-brand-lime/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-lime print:border-emerald-600 print:text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" /> Баталгаажсан
                  </span>
                </div>
                <div className="relative mt-8 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-brand-mint/80 print:text-emerald-700">Certificate of Completion</p>
                  <h1 className="mt-2 font-display text-[28px] font-extrabold leading-tight text-white sm:text-[34px] print:text-brand-deeper">СЕРТИФИКАТ</h1>
                  <p className="mt-1 text-[13px] text-emerald-50/70 print:text-slate-500">ЗӨВ ОФФИС боловсролын төв · ZUV OFFICE EDUCATION CENTER</p>
                </div>
              </div>

              <div className="px-8 py-8 sm:px-12 sm:py-10 print:px-0">
                <p className="text-center text-[12.5px] font-medium uppercase tracking-[0.18em] text-slate-400">Энэхүү сертификатыг</p>
                <p className="mt-2 text-center font-display text-[26px] font-extrabold tracking-tight text-brand-deeper sm:text-[30px]">
                  {fullName(cert.studentLast, cert.studentFirst)}
                </p>
                <p className="mt-1 text-center text-[12px] text-slate-400">Сурагчийн код: {cert.studentCode}</p>

                <div className="my-6 flex items-center justify-center gap-3">
                  <span className="h-px w-16 bg-emerald-900/10" />
                  <Award className="h-5 w-5 text-emerald-600" />
                  <span className="h-px w-16 bg-emerald-900/10" />
                </div>

                <p className="text-center text-[13.5px] leading-relaxed text-slate-600">
                  дараах хөтөлбөрийг амжилттай дүүргэж, шаардлага хангасан тул олголоо:
                </p>
                <div className="mx-auto mt-4 max-w-xl rounded-2xl border border-emerald-900/10 bg-emerald-50/60 px-5 py-4 text-center print:border-emerald-700 print:bg-white">
                  <p className="font-display text-[18px] font-bold leading-snug text-brand-deeper sm:text-[20px]">{cert.title}</p>
                  {cert.courseTitle && <p className="mt-1 text-[12.5px] font-medium text-emerald-700">{cert.courseTitle}</p>}
                  {cert.description && <p className="mt-2 text-[12.5px] leading-relaxed text-slate-500">{cert.description}</p>}
                </div>

                <div className="mt-8 grid gap-4 text-center sm:grid-cols-2">
                  <div className="rounded-2xl bg-slate-50 px-4 py-3.5 print:bg-white">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Олгосон огноо</p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-slate-800">
                      <CalendarDays className="h-4 w-4 text-emerald-600" /> {formatDate(cert.issuedAt)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 px-4 py-3.5 print:bg-white">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Сертификатын дугаар</p>
                    <p className="mt-1 font-mono text-[13.5px] font-bold tracking-wide text-brand-deeper">{cert.number}</p>
                  </div>
                </div>

                <div className="mt-8 flex flex-col items-center gap-2 border-t border-dashed border-slate-200 pt-6 text-center">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <p className="text-[12px] font-semibold text-emerald-800">Энэхүү сертификат нь ЗӨВ ОФФИС-ийн албан ёсны бүртгэлд баталгаажсан.</p>
                  <p className="max-w-md text-[11.5px] leading-relaxed text-slate-400">
                    Баталгаажуулах хуудас: {cert.number}. Цахим хуулбарыг хэвлэж эсвэл PDF болгон хадгалж болно. Баталгаажуулалтын талаар 8806 2134 дугаарт холбогдоно уу.
                  </p>
                </div>
              </div>
            </div>

            <div className="no-print mt-6 flex flex-wrap items-center justify-center gap-3">
              <PrintButton />
              <Link href="/" className="inline-flex h-10 items-center rounded-xl border border-emerald-900/15 bg-white px-4 text-[13px] font-semibold text-brand-deeper hover:bg-emerald-50/60">
                <GraduationCap className="mr-1.5 h-4 w-4" /> ЗӨВ ОФФИС
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
