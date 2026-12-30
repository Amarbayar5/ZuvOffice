"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { loginAction, verifyTwoFactorLoginAction } from "@/app/actions/auth";
import { FormFeedback, useActionToast } from "@/components/ui/action-feedback";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";

type LoginState = ActionState;

export function LoginForm({ next, demoMode }: { next?: string; demoMode?: boolean }) {
  const router = useRouter();
  const [loginState, loginFormAction, loginPending] = useActionState<LoginState, FormData>(loginAction, null);
  const [verifyState, verifyFormAction, verifyPending] = useActionState<LoginState, FormData>(
    verifyTwoFactorLoginAction,
    null,
  );
  const [showPassword, setShowPassword] = useState(false);
  useActionToast(loginState);
  useActionToast(verifyState);

  const step = loginState?.ok ? String(loginState.data?.step ?? "done") : "credentials";
  const redirectTo = verifyState?.ok ? String(verifyState.data?.redirect ?? "") : loginState?.ok ? String(loginState.data?.redirect ?? "") : "";

  useEffect(() => {
    if (loginState?.ok && loginState.data?.step === "setup2fa") {
      router.push("/auth/setup-2fa");
    }
    if (loginState?.ok && loginState.data?.step === "done") {
      const target = String(loginState.data?.redirect ?? "/");
      router.push(target);
      router.refresh();
    }
  }, [loginState, router]);

  useEffect(() => {
    if (verifyState?.ok && verifyState.data?.redirect) {
      router.push(String(verifyState.data.redirect));
      router.refresh();
    }
  }, [verifyState, router]);

  if (step === "2fa") {
    return (
      <div className="animate-fade-up">
        <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
          <ShieldCheck className="h-7 w-7" />
        </div>
        <p className="eyebrow">Хоёр шатлалт баталгаажуулалт</p>
        <h1 className="mt-3 text-[30px] font-extrabold leading-tight text-brand-deeper">Баталгаажуулах код</h1>
        <p className="mt-2.5 text-[14.5px] leading-relaxed text-slate-500">
          Authenticator апп дээрх 6 оронтой кодыг оруулна уу. Код 30 секунд тутам шинэчлэгдэнэ.
        </p>

        <form action={verifyFormAction} className="mt-7 space-y-4">
          <input type="hidden" name="next" value={next ?? ""} />
          <Field label="6 оронтой код" htmlFor="code" error={verifyState?.fieldErrors?.code}>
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
          {verifyState && !verifyState.ok && <FormFeedback state={verifyState} />}
          <SubmitButton size="lg" className="w-full" pendingText="Шалгаж байна...">
            Баталгаажуулах <ArrowRight className="h-4 w-4" />
          </SubmitButton>
        </form>
        <p className="mt-6 text-center text-[13px] text-slate-500">
          <Link href="/auth/login" className="font-semibold text-emerald-700 hover:underline">
            Өөр бүртгэлээр нэвтрэх
          </Link>
        </p>
        {verifyPending && <span className="sr-only">Шалгаж байна</span>}
        {/* redirectTo read to keep hook dependencies predictable */}
        <span className="hidden">{redirectTo}</span>
      </div>
    );
  }

  return (
    <div className="animate-fade-up">
      <p className="eyebrow">Системд нэвтрэх</p>
      <h1 className="mt-3 text-[32px] font-extrabold leading-tight text-brand-deeper sm:text-[36px]">Тавтай морил</h1>
      <p className="mt-2.5 text-[14.5px] leading-relaxed text-slate-500">
        Өөрийн бүртгэлээр нэвтэрч, сургалтын мэдээллээ удирдана уу.
      </p>

      <form action={loginFormAction} className="mt-8 space-y-4" noValidate>
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label="Имэйл хаяг" htmlFor="email" error={loginState?.fieldErrors?.email}>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              placeholder="name@zuvoffice.mn"
              required
              className="h-12 pl-10"
            />
          </div>
        </Field>
        <Field label="Нууц үг" htmlFor="password" error={loginState?.fieldErrors?.password}>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              required
              className="h-12 pl-10 pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              aria-label={showPassword ? "Нууц үгийг нуух" : "Нууц үгийг харуулах"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <div className="flex items-center justify-between pt-0.5">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <KeyRound className="h-3.5 w-3.5" /> Аюулгүй нэвтрэлт
          </span>
          <Link href="/auth/forgot-password" className="text-[13px] font-semibold text-emerald-700 hover:underline">
            Нууц үгээ мартсан?
          </Link>
        </div>

        {loginState && !loginState.ok && <FormFeedback state={loginState} />}

        <SubmitButton size="lg" className="mt-2 w-full" pendingText="Нэвтэрч байна...">
          Нэвтрэх <ArrowRight className="h-4 w-4" />
        </SubmitButton>
        {loginPending && <span className="sr-only">Нэвтэрч байна</span>}
      </form>

      <div className="mt-7 rounded-2xl border border-emerald-900/10 bg-emerald-50/50 px-4 py-3.5 text-[13px] leading-relaxed text-slate-600">
        <span className="font-semibold text-brand-deeper">Бүртгэл байхгүй юу?</span> Сурагчийн бүртгэлийг захиргаа
        баталгаажуулсны дараа нэвтрэх мэдээллийг танд хүргэнэ.{" "}
        <Link href="/contact" className="font-semibold text-emerald-700 hover:underline">Холбогдох</Link>
      </div>

      {demoMode && (
        <details className="group mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-3 text-[12.5px] text-slate-600">
          <summary className="cursor-pointer select-none font-semibold text-slate-700">
            Демо орчны туршилтын эрхүүд
          </summary>
          <div className="mt-3 space-y-1.5 font-mono text-[12px] leading-relaxed">
            <p><span className="font-sans font-semibold text-slate-700">Админ:</span> admin@zuvoffice.mn</p>
            <p><span className="font-sans font-semibold text-slate-700">Багш:</span> teacher@zuvoffice.mn</p>
            <p><span className="font-sans font-semibold text-slate-700">Сурагч:</span> student@zuvoffice.mn</p>
            <p><span className="font-sans font-semibold text-slate-700">Нууц үг:</span> ZuvOffice#2026</p>
            <p className="pt-1 font-sans text-[11.5px] text-slate-500">
              Админ анх нэвтрэхэд 2FA (Authenticator) тохируулахыг шаардана.
            </p>
          </div>
        </details>
      )}

      <p className="mt-6 text-center text-xs leading-relaxed text-slate-400">
        Нэвтэрснээр та{" "}
        <Link href="/privacy" className="underline decoration-slate-300 underline-offset-2 hover:text-emerald-700">Нууцлалын журам</Link>{" "}
        болон{" "}
        <Link href="/cookies" className="underline decoration-slate-300 underline-offset-2 hover:text-emerald-700">Cookie бодлого</Link>-ыг зөвшөөрч байна.
      </p>
    </div>
  );
}
