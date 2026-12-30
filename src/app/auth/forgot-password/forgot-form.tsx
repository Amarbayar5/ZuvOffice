"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, MailCheck } from "lucide-react";
import { forgotPasswordAction } from "@/app/actions/auth";
import { FormFeedback, useActionToast } from "@/components/ui/action-feedback";
import { Field, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(forgotPasswordAction, null);
  useActionToast(state);
  const devResetUrl = state?.ok && typeof state.data?.devResetUrl === "string" ? state.data.devResetUrl : null;

  return (
    <div className="animate-fade-up">
      <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
        <MailCheck className="h-7 w-7" />
      </div>
      <p className="eyebrow">Нууц үг сэргээх</p>
      <h1 className="mt-3 text-[30px] font-extrabold leading-tight text-brand-deeper">Нууц үгээ мартсан уу?</h1>
      <p className="mt-2.5 text-[14.5px] leading-relaxed text-slate-500">
        Бүртгэлтэй имэйл хаягаа оруулна уу. Бид нэг удаагийн сэргээх холбоос илгээнэ.
      </p>

      <form action={formAction} className="mt-7 space-y-4">
        <Field label="Имэйл хаяг" htmlFor="email" error={state?.fieldErrors?.email}>
          <Input id="email" name="email" type="email" autoComplete="email" placeholder="name@zuvoffice.mn" required className="h-12" />
        </Field>
        {state && <FormFeedback state={state} />}
        {devResetUrl && (
          <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-3.5 text-[12.5px] leading-relaxed text-amber-900">
            <p className="font-semibold">Локал орчны сэргээх холбоос (SMTP тохируулаагүй үед л харагдана):</p>
            <Link href={devResetUrl} className="mt-1.5 block break-all font-mono text-[11.5px] text-emerald-800 underline">
              {devResetUrl}
            </Link>
          </div>
        )}
        <SubmitButton size="lg" className="w-full" pendingText="Илгээж байна...">
          Сэргээх холбоос авах <ArrowRight className="h-4 w-4" />
        </SubmitButton>
      </form>

      <Link href="/auth/login" className="mt-6 inline-flex items-center gap-2 text-[13px] font-semibold text-emerald-700 hover:underline">
        <ArrowLeft className="h-4 w-4" /> Нэвтрэх хуудас руу буцах
      </Link>
    </div>
  );
}
