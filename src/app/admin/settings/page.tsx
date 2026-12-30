import { eq } from "drizzle-orm";
import { Building2, CheckCircle2, KeyRound, Lock, Phone, Save, Settings as SettingsIcon, ShieldCheck } from "lucide-react";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { getSettings, settingNumber, settingString } from "@/lib/settings";
import { PageHeading } from "@/components/portal/page-heading";
import { SectionCard } from "@/components/portal/ui";
import { StandaloneForm } from "@/components/portal/action-form";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { updateSettingsAction } from "@/app/actions/admin-finance";
import { changeOwnPasswordAction } from "@/app/actions/auth";
import { formatDateTime } from "@/lib/format";
import { fullName } from "@/lib/utils";

export const metadata = { title: "Тохиргоо" };

export default async function AdminSettingsPage() {
  const user = await requireRolePage("ADMIN");
  const db = await getDb();
  const settings = await getSettings();
  const [me] = await db
    .select({
      email: s.users.email,
      firstName: s.users.firstName,
      lastName: s.users.lastName,
      lastLoginAt: s.users.lastLoginAt,
      twoFactorEnabled: s.users.twoFactorEnabled,
      twoFactorConfirmedAt: s.users.twoFactorConfirmedAt,
      createdAt: s.users.createdAt,
    })
    .from(s.users)
    .where(eq(s.users.id, user.userId))
    .limit(1);

  return (
    <>
      <PageHeading
        icon={SettingsIcon}
        title="Системийн тохиргоо"
        description="Байгууллагын мэдээлэл, холбоо барих мэдээлэл, үнэлгээ болон хуулийн баримтын тохиргоог удирдана. Өөрчлөлт бүр аудит бүртгэлд хадгалагдана."
      />

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <SectionCard title="Нийтийн сайтын тохиргоо" description="Эдгээр мэдээлэл нийтийн сайтын толгой, хөл болон холбоо барих хэсэгт харагдана.">
            <StandaloneForm action={updateSettingsAction} submitLabel="Хадгалах" pendingText="Хадгалж байна..." footerClassName="justify-end">
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2 text-[12px] font-bold uppercase tracking-wider text-slate-400">
                  <Building2 className="h-3.5 w-3.5" /> Байгууллага
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Байгууллагын нэр" required>
                    <Input name="org.name" required maxLength={120} defaultValue={settingString(settings, "org.name", "ЗӨВ ОФФИС")} />
                  </Field>
                  <Field label="Англи нэр">
                    <Input name="org.nameEn" maxLength={160} defaultValue={settingString(settings, "org.nameEn", "ZUV OFFICE EDUCATION CENTER")} />
                  </Field>
                  <Field label="Уриа" className="sm:col-span-2">
                    <Textarea name="org.slogan" maxLength={240} rows={2} defaultValue={settingString(settings, "org.slogan", "")} />
                  </Field>
                </div>

                <div className="flex items-center gap-2 border-b border-slate-100 pb-2 pt-2 text-[12px] font-bold uppercase tracking-wider text-slate-400">
                  <Phone className="h-3.5 w-3.5" /> Холбоо барих
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Утас" required>
                    <Input name="contact.phone" required maxLength={40} minLength={6} defaultValue={settingString(settings, "contact.phone", "8806 2134")} />
                  </Field>
                  <Field label="Имэйл" required>
                    <Input name="contact.email" type="email" required maxLength={160} defaultValue={settingString(settings, "contact.email", "zuvoffice@gmail.com")} />
                  </Field>
                  <Field label="Хаяг" className="sm:col-span-2">
                    <Input name="contact.address" maxLength={240} defaultValue={settingString(settings, "contact.address", "")} />
                  </Field>
                  <Field label="Facebook холбоос">
                    <Input name="contact.facebook" type="url" maxLength={300} defaultValue={settingString(settings, "contact.facebook", "")} placeholder="https://www.facebook.com/..." />
                  </Field>
                  <Field label="Газрын зургийн хайлтын үг" hint="Google Maps-д хайх текст.">
                    <Input name="contact.mapQuery" maxLength={200} defaultValue={settingString(settings, "contact.mapQuery", "Tsetserleg, Arkhangai, Mongolia")} />
                  </Field>
                </div>

                <div className="flex items-center gap-2 border-b border-slate-100 pb-2 pt-2 text-[12px] font-bold uppercase tracking-wider text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5" /> Үнэлгээ ба хуулийн баримт
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Тэнцэх хувь (%)" hint="Дүнгийн тайланд ашиглагдана (0-100).">
                    <Input name="grading.passingPercent" type="number" min={0} max={100} step={1} required defaultValue={settingNumber(settings, "grading.passingPercent", 60)} />
                  </Field>
                  <Field label="Нууцлалын журмын хувилбар" hint="Журам шинэчлэгдэхэд хувилбарыг өөрчилнө." required>
                    <Input name="site.privacyVersion" required maxLength={40} defaultValue={settingString(settings, "site.privacyVersion", "2026-01")} placeholder="2026-01" />
                  </Field>
                </div>
              </div>
            </StandaloneForm>
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard title="Миний бүртгэл" description="Нэвтэрсэн администраторын мэдээлэл.">
            <dl className="space-y-3 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Хэрэглэгч</dt>
                <dd className="text-right font-semibold text-slate-800">{me ? fullName(me.lastName, me.firstName) : fullName(user.lastName, user.firstName)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Имэйл</dt>
                <dd className="text-right text-slate-700">{me?.email ?? user.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Хоёр шатлалт баталгаажуулалт</dt>
                <dd>
                  {me?.twoFactorEnabled ? (
                    <Badge variant="success"><CheckCircle2 className="h-3 w-3" /> Идэвхтэй</Badge>
                  ) : (
                    <Badge variant="danger">Идэвхгүй</Badge>
                  )}
                </dd>
              </div>
              {me?.twoFactorConfirmedAt && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">2FA тохируулсан</dt>
                  <dd className="text-right text-[12px] text-slate-600">{formatDateTime(me.twoFactorConfirmedAt)}</dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Сүүлд нэвтэрсэн</dt>
                <dd className="text-right text-[12px] text-slate-600">{me?.lastLoginAt ? formatDateTime(me.lastLoginAt) : "—"}</dd>
              </div>
            </dl>
            <div className="mt-4 rounded-xl bg-emerald-50/70 px-3.5 py-3 text-[12px] leading-relaxed text-emerald-900">
              <Lock className="mr-1 inline h-3.5 w-3.5" /> Администраторын бүртгэлд хоёр шатлалт баталгаажуулалт (TOTP) заавал шаардагдана. 2FA-г идэвхжүүлээгүй бол дараагийн нэвтрэлтэд тохируулах хуудас руу шилжинэ.
            </div>
          </SectionCard>

          <SectionCard title="Нууц үг солих" description="Аюулгүй байдлын үүднээс тогтмол солихыг зөвлөнө.">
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

          <SectionCard title="Аюулгүй байдлын мэдээлэл">
            <ul className="space-y-2.5 text-[12.5px] leading-relaxed text-slate-500">
              <li className="flex gap-2"><KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Сессийн хугацаа: {settingNumber(settings, "security.sessionHours", 12)} цаг. Сесс нь өгөгдлийн санд хадгалагдаж, шаардлагатай үед хүчингүй болгоно.</li>
              <li className="flex gap-2"><Save className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Тохиргооны өөрчлөлт бүр <code className="rounded bg-slate-100 px-1">audit_logs</code> хүснэгтэд хуучин болон шинэ утгатай хамт хадгалагдана.</li>
              <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Нэвтрэх оролдлого 5 удаа дараалан бүтэлгүй болсны дараа бүртгэл 15 минутын турш түр түгжигдэнэ.</li>
            </ul>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
