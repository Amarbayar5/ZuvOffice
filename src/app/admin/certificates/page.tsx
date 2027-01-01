import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { Award, ExternalLink, Plus, ScrollText, Trash2 } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard, StatCard } from "@/components/portal/ui";
import { ModalForm, InlineAction } from "@/components/portal/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { deleteCertificateAction, issueCertificateAction } from "@/app/actions/admin-finance";
import { formatDate } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Сертификат" };

export default async function AdminCertificatesPage() {
  await requireRolePage("ADMIN");
  const db = await getDb();
  const [certificates, students, courses] = await Promise.all([
    db
      .select({
        id: s.certificates.id,
        number: s.certificates.certificateNumber,
        title: s.certificates.title,
        description: s.certificates.description,
        issuedAt: s.certificates.issuedAt,
        createdAt: s.certificates.createdAt,
        studentLast: s.users.lastName,
        studentFirst: s.users.firstName,
        studentCode: s.students.studentCode,
        courseTitle: s.courses.title,
      })
      .from(s.certificates)
      .innerJoin(s.students, eq(s.certificates.studentId, s.students.id))
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .leftJoin(s.courses, eq(s.certificates.courseId, s.courses.id))
      .orderBy(desc(s.certificates.createdAt))
      .limit(200),
    db
      .select({ id: s.students.id, code: s.students.studentCode, lastName: s.users.lastName, firstName: s.users.firstName, grade: s.students.grade })
      .from(s.students)
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .where(sql`${s.students.deletedAt} is null`)
      .orderBy(sql`${s.users.lastName} asc`),
    db.select({ id: s.courses.id, title: s.courses.title }).from(s.courses).where(sql`${s.courses.deletedAt} is null`).orderBy(s.courses.title),
  ]);

  return (
    <>
      <PageHeading
        icon={ScrollText}
        title="Сертификат"
        description="Сурагчдад сертификат олгож, дугаарыг нь нийтийн «Баталгаажуулах» хуудсаар шалгах боломжтой болгоно."
        actions={
          <ModalForm
            trigger={<><Plus className="h-3.5 w-3.5" /> Сертификат олгох</>}
            triggerVariant="primary"
            title="Сертификат олгох"
            description="Сертификатын дугаар автоматаар үүсэж, сурагчид мэдэгдэл очно."
            action={issueCertificateAction}
            submitLabel="Олгох"
            size="md"
          >
            <Field label="Сурагч" required>
              <Select name="studentId" required defaultValue="">
                <option value="">Сурагч сонгоно уу</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>{fullName(st.lastName, st.firstName)} · {st.grade} · {st.code}</option>
                ))}
              </Select>
            </Field>
            <Field label="Сургалт (сонголтоор)">
              <Select name="courseId" defaultValue="">
                <option value="">Сургалтгүй</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </Select>
            </Field>
            <Field label="Сертификатын нэр" required>
              <Input name="title" required maxLength={180} placeholder="Жишээ: IELTS 6.5 бэлтгэл — төгссөн" />
            </Field>
            <Field label="Тайлбар (сонголтоор)">
              <Textarea name="description" maxLength={500} rows={3} placeholder="Жишээ: 2025-2026 оны хичээлийн жилд амжилттай суралцсан." />
            </Field>
          </ModalForm>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Нийт сертификат" value={certificates.length} icon={ScrollText} tone="emerald" />
        <StatCard label="Энэ жил олгосон" value={certificates.filter((c) => c.issuedAt.startsWith(String(new Date().getFullYear()))).length} icon={Award} tone="sky" />
        <StatCard label="Сургалттай холбосон" value={certificates.filter((c) => c.courseTitle).length} icon={Award} tone="lime" />
      </div>

      <div className="mt-5">
        <SectionCard title={`Олгогдсон сертификатууд (${certificates.length})`} bodyClassName="p-0 sm:p-0">
          {certificates.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <ScrollText className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-3 text-sm text-slate-500">Сертификат олгоогүй байна. «Сертификат олгох» товчоор эхлээрэй.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Дугаар</th>
                    <th>Эзэмшигч</th>
                    <th>Сертификат</th>
                    <th>Олгосон огноо</th>
                    <th className="text-right">Үйлдэл</th>
                  </tr>
                </thead>
                <tbody>
                  {certificates.map((c) => (
                    <tr key={c.id}>
                      <td className="font-mono text-[12px] font-semibold text-brand-deeper">{c.number}</td>
                      <td>
                        <p className="font-semibold text-slate-800">{fullName(c.studentLast, c.studentFirst)}</p>
                        <p className="font-mono text-[11px] text-slate-400">{c.studentCode}</p>
                      </td>
                      <td className="max-w-[320px]">
                        <p className="text-[13px] font-semibold text-slate-800">{c.title}</p>
                        <p className="text-[11.5px] text-slate-400">{c.courseTitle ?? "Ерөнхий"}{c.description ? ` · ${c.description}` : ""}</p>
                      </td>
                      <td className="whitespace-nowrap text-[12.5px] text-slate-600">{formatDate(c.issuedAt)}</td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <Link href={`/verify/${c.number}`} target="_blank" className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">
                            <ExternalLink className="h-3.5 w-3.5" /> Баталгаажуулах хуудас
                          </Link>
                          <InlineAction action={deleteCertificateAction} fields={{ id: c.id }} variant="ghost" size="xs" className="text-rose-600 hover:bg-rose-50" confirm={`${c.number} дугаартай сертификатыг устгах уу? Нийтийн баталгаажуулалт ажиллахаа болино.`} label="Сертификат устгах">
                            <Trash2 className="h-3.5 w-3.5" />
                          </InlineAction>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    </>
  );
}
