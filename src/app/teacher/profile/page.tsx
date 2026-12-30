import { eq } from "drizzle-orm";
import { BadgeCheck, BellRing, KeyRound, Mail, UserRound } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireTeacherPage } from "@/lib/auth/session";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard } from "@/components/portal/ui";
import { StandaloneForm } from "@/components/portal/action-form";
import { Field, Input, Checkbox } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { updateOwnProfileAction } from "@/app/actions/profile";
import { changeOwnPasswordAction } from "@/app/actions/auth";
import { formatDateTime } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Профайл" };

export default async function TeacherProfilePage() {
  const { user, teacher } = await requireTeacherPage();
  const db = await getDb();
  const [me] = await db.select().from(s.users).where(eq(s.users.id, user.userId)).limit(1);
  const prefs = (me?.notificationPrefs ?? {}) as { email?: boolean; inApp?: boolean; deadlines?: boolean; grades?: boolean };

  return (
    <>
      <PageHeading
        icon={UserRound}
        title="Профайл"
        description="Өөрийн мэдээлэл, мэдэгдлийн тохиргоо, нууц үгээ шинэчилнэ."
      />

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <SectionCard title="Хувийн мэдээлэл" description="Нэр, утас, имэйл хаягийг шинэчилнэ. Имэйл хаягийг зөвхөн захиргаа өөрчилнө.">
            <StandaloneForm action={updateOwnProfileAction} submitLabel="Хадгалах" footerClassName="justify-end">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Овог" required>
                  <Input name="lastName" required minLength={1} maxLength={80} defaultValue={me?.lastName ?? ""} autoComplete="family-name" />
                </Field>
                <Field label="Нэр" required>
                  <Input name="firstName" required minLength={1} maxLength={80} defaultValue={me?.firstName ?? ""} autoComplete="given-name" />
                </Field>
                <Field label="Имэйл" hint="Нэвтрэх имэйл хаяг (захиргаагаар солигдоно).">
                  <Input value={me?.email ?? ""} disabled readOnly className="bg-slate-50 text-slate-500" />
                </Field>
                <Field label="Утас">
                  <Input name="phone" maxLength={24} defaultValue={me?.phone ?? ""} placeholder="8806 2134" autoComplete="tel" />
                </Field>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="mb-3 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-slate-400">
                  <BellRing className="h-3.5 w-3.5" /> Мэдэгдлийн тохиргоо
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-[13px] font-medium text-slate-700">
                    <Checkbox name="prefInApp" defaultChecked={prefs.inApp ?? true} />
                    Системийн мэдэгдэл (портал дотор)
                  </label>
                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-[13px] font-medium text-slate-700">
                    <Checkbox name="prefEmail" defaultChecked={prefs.email ?? true} />
                    Имэйл мэдэгдэл
                  </label>
                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-[13px] font-medium text-slate-700">
                    <Checkbox name="prefDeadlines" defaultChecked={prefs.deadlines ?? true} />
                    Хугацааны сануулга
                  </label>
                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-[13px] font-medium text-slate-700">
                    <Checkbox name="prefGrades" defaultChecked={prefs.grades ?? true} />
                    Илгээлт, үнэлгээний мэдэгдэл
                  </label>
                </div>
              </div>
            </StandaloneForm>
          </SectionCard>

          <SectionCard title="Нууц үг солих" description="Аюулгүй байдлын үүднээс дор хаяж 6 сар тутам солихыг зөвлөнө.">
            <StandaloneForm action={changeOwnPasswordAction} submitLabel="Нууц үг солих" pendingText="Солиж байна..." footerClassName="justify-end">
              <Field label="Одоогийн нууц үг" required>
                <Input name="currentPassword" type="password" required autoComplete="current-password" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Шинэ нууц үг" required hint="8+ тэмдэгт, үсэг болон тоо.">
                  <Input name="newPassword" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
                </Field>
                <Field label="Шинэ нууц үг давтах" required>
                  <Input name="confirmPassword" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
                </Field>
              </div>
            </StandaloneForm>
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard title="Багшийн мэдээлэл">
            <dl className="space-y-3 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Багшийн код</dt>
                <dd className="font-mono text-[12px] font-semibold text-slate-700">{teacher.teacherCode}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Нэр</dt>
                <dd className="text-right font-semibold text-slate-800">{fullName(me?.lastName ?? "", me?.firstName ?? "")}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Мэргэжил</dt>
                <dd className="text-right text-slate-700">{teacher.specialization ?? "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Ажилд орсон</dt>
                <dd className="text-right text-slate-700">{teacher.hiredAt ? formatDateTime(teacher.hiredAt) : "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Имэйл</dt>
                <dd className="inline-flex items-center gap-1 text-right text-[12px] text-slate-700"><Mail className="h-3.5 w-3.5 text-slate-400" /> {me?.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Сүүлд нэвтэрсэн</dt>
                <dd className="text-right text-[12px] text-slate-600">{me?.lastLoginAt ? formatDateTime(me.lastLoginAt) : "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Хоёр шатлалт баталгаажуулалт</dt>
                <dd>
                  {me?.twoFactorEnabled ? (
                    <Badge variant="success"><BadgeCheck className="h-3 w-3" /> Идэвхтэй</Badge>
                  ) : (
                    <Badge variant="neutral">Идэвхгүй</Badge>
                  )}
                </dd>
              </div>
            </dl>
          </SectionCard>

          <SectionCard title="Аюулгүй байдлын зөвлөмж">
            <ul className="space-y-2 text-[12.5px] leading-relaxed text-slate-500">
              <li className="flex gap-2"><KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Нууц үгээ бусдад бүү дамжуул. Багшийн эрхээр зөвхөн өөрийн бүлгийн сурагчдын мэдээлэлд хандана.</li>
              <li className="flex gap-2"><KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Дүн, ирцийн засвар бүр шалтгааны хамт аудит бүртгэлд үлддэг.</li>
              <li className="flex gap-2"><KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Нийтийн компьютерээс гарсны дараа «Гарах» товчийг дарна уу.</li>
            </ul>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
