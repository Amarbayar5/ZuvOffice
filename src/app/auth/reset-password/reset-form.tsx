"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, KeyRound, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { resetPasswordAction } from "@/app/actions/auth";
import { FormFeedback, useActionToast } from "@/components/ui/action-feedback";
import { Field, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(resetPasswordAction, null);
  useActionToast(state);
  const [show, setShow] = useState(false);

  if (state?.ok) {
    return (
      <div className="animate-fade-up text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="text-[28px] font-extrabold text-brand-deeper">Нууц үг шинэчлэгдлээ</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-500">
          Аюулгүй байдлын үүднээс бүх идэвхтэй сесссийг хаасан. Шинэ нууц үгээрээ нэвтэрнэ үү.
        </p>
        <Link href="/auth/login" className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-dark px-6 text-sm font-semibold text-white hover:bg-brand-deeper">
          Нэвтрэх хуудас <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="animate-fade-up">
      <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
        <KeyRound className="h-7 w-7" />
      </div>
      <p className="eyebrow">Шинэ нууц үг</p>
      <h1 className="mt-3 text-[30px] font-extrabold leading-tight text-brand-deeper">Нууц үгээ шинэчилнэ үү</h1>
      <p className="mt-2.5 text-[14.5px] leading-relaxed text-slate-500">
        Дор хаяж 8 тэмдэгт, үсэг болон тоо агуулсан нууц үг сонгоно уу.
      </p>

      <form action={formAction} className="mt-7 space-y-4">
        <input type="hidden" name="token" value={token} />
        <Field label="Шинэ нууц үг" htmlFor="password" error={state?.fieldErrors?.password}>
          <div className="relative">
            <Input id="password" name="password" type={show ? "text" : "password"} autoComplete="new-password" required className="h-12 pr-11" />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Нууц үг харуулах">
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <Field label="Шинэ нууц үг давтах" htmlFor="confirmPassword" error={state?.fieldErrors?.confirmPassword}>
          <Input id="confirmPassword" name="confirmPassword" type={show ? "text" : "password"} autoComplete="new-password" required className="h-12" />
        </Field>
        {state && !state.ok && <FormFeedback state={state} />}
        <SubmitButton size="lg" className="w-full" pendingText="Хадгалж байна...">
          Нууц үг шинэчлэх <ArrowRight className="h-4 w-4" />
        </SubmitButton>
      </form>
      <p className="mt-5 text-center text-[13px] text-slate-500">
        <Link href="/auth/login" className="font-semibold text-emerald-700 hover:underline">Нэвтрэх хуудас руу буцах</Link>
      </p>
    </div>
  );
}
