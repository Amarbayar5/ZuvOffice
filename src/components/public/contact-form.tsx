"use client";

import { useActionState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { submitContactAction } from "@/app/actions/public";
import { FormFeedback, useActionToast } from "@/components/ui/action-feedback";
import { Field, Input, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";

export function ContactForm() {
  const [state, action] = useActionState<ActionState, FormData>(submitContactAction, null);
  useActionToast(state);

  if (state?.ok) {
    return (
      <div className="flex flex-col items-center rounded-3xl border border-emerald-200 bg-emerald-50/60 px-6 py-12 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-sm">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h3 className="font-display text-xl font-bold text-brand-deeper">Мессеж амжилттай илгээгдлээ</h3>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-600">
          {state.message ?? "Бид тантай удахгүй холбогдох болно."}
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Таны нэр" htmlFor="c-name" required error={state?.fieldErrors?.fullName}>
          <Input id="c-name" name="fullName" placeholder="Овог Нэр" autoComplete="name" required />
        </Field>
        <Field label="Утасны дугаар" htmlFor="c-phone" required error={state?.fieldErrors?.phone}>
          <Input id="c-phone" name="phone" placeholder="8800 0000" inputMode="tel" autoComplete="tel" required />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Имэйл (заавал биш)" htmlFor="c-email" error={state?.fieldErrors?.email}>
          <Input id="c-email" name="email" type="email" placeholder="name@example.com" autoComplete="email" />
        </Field>
        <Field label="Сэдэв" htmlFor="c-subject" required error={state?.fieldErrors?.subject}>
          <Input id="c-subject" name="subject" placeholder="Жишээ: Хичээлийн хуваарийн талаар" required />
        </Field>
      </div>
      <Field label="Мессеж" htmlFor="c-message" required error={state?.fieldErrors?.message}>
        <Textarea id="c-message" name="message" rows={5} placeholder="Асуулт, санал хүсэлтээ бичнэ үү..." required />
      </Field>
      <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="c-website">Вэбсайт</label>
        <input id="c-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {state && !state.ok && <FormFeedback state={state} />}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="max-w-xs text-[12px] leading-relaxed text-slate-400">
          Таны мэдээллийг зөвхөн хүсэлтэд хариулах зорилгоор ашиглана.
        </p>
        <SubmitButton size="lg" pendingText="Илгээж байна...">
          Мессеж илгээх <Send className="h-4 w-4" />
        </SubmitButton>
      </div>
    </form>
  );
}
