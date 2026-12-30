"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck, Smartphone } from "lucide-react";
import { setupTwoFactorAction } from "@/app/actions/auth";
import { FormFeedback, useActionToast } from "@/components/ui/action-feedback";
import { Field, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";

export function SetupTwoFactorForm({
  email,
  qrDataUrl,
  secret,
}: {
  email: string;
  qrDataUrl: string;
  secret: string;
}) {
  const router = useRouter();
  const [state, formAction] = useActionState<ActionState, FormData>(setupTwoFactorAction, null);
  useActionToast(state);

  useEffect(() => {
    if (state?.ok && state.data?.redirect) {
      router.push(String(state.data.redirect));
      router.refresh();
    }
  }, [state, router]);

  return (
    <div className="animate-fade-up">
      <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
        <ShieldCheck className="h-7 w-7" />
      </div>
      <p className="eyebrow">Аюулгүй байдлын тохиргоо</p>
      <h1 className="mt-3 text-[30px] font-extrabold leading-tight text-brand-deeper">2 шатлалт баталгаажуулалт</h1>
      <p className="mt-2.5 text-[14.5px] leading-relaxed text-slate-500">
        Администраторын эрхэд 2FA заавал шаардагдана. {email} бүртгэлээ Authenticator апп-тай холбоно уу.
      </p>

      <div className="mt-7 grid gap-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-5 sm:grid-cols-[168px_1fr] sm:items-center">
        <div className="mx-auto rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrDataUrl} alt="2FA QR код" width={148} height={148} className="h-[148px] w-[148px]" />
        </div>
        <div className="text-[13px] leading-relaxed text-slate-600">
          <p className="mb-2 flex items-center gap-2 font-semibold text-slate-800">
            <Smartphone className="h-4 w-4 text-emerald-700" /> Хэрхэн холбох вэ?
          </p>
          <ol className="list-decimal space-y-1.5 pl-4">
            <li>Google Authenticator, Microsoft Authenticator эсвэл Authy апп нээнэ.</li>
            <li>QR кодыг сканнердана.</li>
            <li>Апп дээр гарсан 6 оронтой кодыг доор оруулна.</li>
          </ol>
          <p className="mt-3 rounded-lg bg-white px-3 py-2 font-mono text-[11.5px] tracking-wider text-slate-600 ring-1 ring-slate-200">
            {secret.match(/.{1,4}/g)?.join(" ")}
          </p>
          <p className="mt-1.5 text-[11.5px] text-slate-400">QR ажиллахгүй бол энэ кодыг гараар оруулна уу.</p>
        </div>
      </div>

      <form action={formAction} className="mt-6 space-y-4">
        <Field label="Апп дээрх 6 оронтой код" htmlFor="code" error={state?.fieldErrors?.code}>
          <Input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
            autoFocus
            placeholder="••••••"
            className="h-14 text-center font-display text-2xl font-bold tracking-[0.5em]"
          />
        </Field>
        {state && !state.ok && <FormFeedback state={state} />}
        <SubmitButton size="lg" className="w-full" pendingText="Баталгаажуулж байна...">
          Идэвхжүүлж нэвтрэх <ArrowRight className="h-4 w-4" />
        </SubmitButton>
      </form>

      <p className="mt-5 text-center text-[12.5px] leading-relaxed text-slate-400">
        Тохиргоог 15 минутын дотор дуусгана уу. Хугацаа дуусвал дахин нэвтэрч дахин эхлүүлнэ.
      </p>
    </div>
  );
}
