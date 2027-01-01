"use client";

import * as React from "react";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { buttonVariants, type ButtonProps } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

const FIELD_LABELS: Record<string, string> = {
  firstName: "Нэр",
  lastName: "Овог",
  email: "Имэйл",
  phone: "Утас",
  password: "Нууц үг",
  newPassword: "Шинэ нууц үг",
  currentPassword: "Одоогийн нууц үг",
  confirmPassword: "Нууц үг давтах",
  dateOfBirth: "Төрсөн огноо",
  grade: "Анги",
  guardianName: "Асран хамгаалагчийн нэр",
  guardianRelationship: "Хамаарал",
  guardianPhone: "Асран хамгаалагчийн утас",
  title: "Гарчиг",
  name: "Нэр",
  code: "Код",
  slug: "Slug",
  summary: "Товч тайлбар",
  description: "Тайлбар",
  category: "Ангилал",
  content: "Агуулга",
  excerpt: "Товч агуулга",
  status: "Төлөв",
  startDate: "Эхлэх огноо",
  endDate: "Дуусах огноо",
  dueDate: "Төлөх хугацаа",
  dueAt: "Хугацаа",
  amount: "Дүн",
  score: "Оноо",
  maxScore: "Дээд оноо",
  weight: "Жин",
  reason: "Шалтгаан",
  assessedAt: "Үнэлсэн огноо",
  assessmentTitle: "Үнэлгээний нэр",
  assessmentType: "Үнэлгээний төрөл",
  classId: "Бүлэг",
  classIds: "Бүлгүүд",
  courseId: "Сургалт",
  teacherId: "Багш",
  studentId: "Сурагч",
  invoiceId: "Нэхэмжлэл",
  assignmentId: "Даалгавар",
  imageUrl: "Зураг",
  imageFile: "Зургийн файл",
  file: "Файл",
  instructions: "Заавар",
  body: "Агуулга",
  submitLabel: "Хадгалах",
};

export function FieldErrorSummary({ state }: { state: ActionState }) {
  if (!state?.fieldErrors) return null;
  const entries = Object.entries(state.fieldErrors).filter(([, v]) => Boolean(v));
  if (entries.length === 0) return null;
  if (state.error && entries.length === 1 && state.error === entries[0][1]) return null;
  return (
    <ul className="space-y-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-700">
      {entries.map(([key, msg]) => (
        <li key={key} className="flex items-start gap-1.5">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            <span className="font-semibold">{FIELD_LABELS[key] ?? key}:</span> {msg}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function StateFeedback({ state, className }: { state: ActionState; className?: string }) {
  if (!state) return null;
  return (
    <div className={cn("space-y-2", className)}>
      {state.ok && state.message && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      )}
      {!state.ok && state.error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] font-medium text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}
      <FieldErrorSummary state={state} />
    </div>
  );
}

function ModalFormBody({
  action,
  children,
  submitLabel,
  pendingText,
  submitVariant = "primary",
  onDone,
  onCancel,
  extraFooter,
}: {
  action: Action;
  children: React.ReactNode;
  submitLabel: string;
  pendingText?: string;
  submitVariant?: ButtonProps["variant"];
  onDone: () => void;
  onCancel: () => void;
  extraFooter?: React.ReactNode;
}) {
  const [state, formAction] = useActionState(action, null);
  const last = useRef<ActionState>(null);
  useEffect(() => {
    if (!state || state === last.current) return;
    last.current = state;
    if (state.ok) {
      toast.success(state.message ?? "Амжилттай хадгалагдлаа.");
      onDone();
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state, onDone]);

  return (
    <form action={formAction} className="space-y-4">
      <StateFeedback state={state} />
      {children}
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
        {extraFooter}
        <button type="button" onClick={onCancel} className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
          Болих
        </button>
        <SubmitButton size="sm" variant={submitVariant} pendingText={pendingText}>
          {submitLabel}
        </SubmitButton>
      </div>
    </form>
  );
}

/**
 * A dialog containing a server-action form. The form state resets every time the
 * dialog opens, and the dialog closes automatically when the action succeeds.
 */
export function ModalForm({
  trigger,
  triggerVariant = "outline",
  triggerSize = "sm",
  triggerClassName,
  triggerTitle,
  title,
  description,
  action,
  children,
  submitLabel = "Хадгалах",
  pendingText,
  submitVariant = "primary",
  size = "lg",
  defaultOpen = false,
  extraFooter,
}: {
  trigger: React.ReactNode;
  triggerVariant?: ButtonProps["variant"];
  triggerSize?: ButtonProps["size"];
  triggerClassName?: string;
  triggerTitle?: string;
  title: string;
  description?: string;
  action: Action;
  children: React.ReactNode;
  submitLabel?: string;
  pendingText?: string;
  submitVariant?: ButtonProps["variant"];
  size?: "sm" | "md" | "lg" | "xl";
  defaultOpen?: boolean;
  extraFooter?: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [session, setSession] = useState(0);
  const handleOpen = (next: boolean) => {
    if (next) setSession((s) => s + 1);
    setOpen(next);
  };
  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      {!defaultOpen && (
        <DialogTrigger asChild>
          <button
            type="button"
            title={triggerTitle}
            className={cn(buttonVariants({ variant: triggerVariant, size: triggerSize }), triggerClassName)}
          >
            {trigger}
          </button>
        </DialogTrigger>
      )}
      <DialogContent title={title} description={description} size={size}>
        {open && (
          <ModalFormBody
            key={session}
            action={action}
            submitLabel={submitLabel}
            pendingText={pendingText}
            submitVariant={submitVariant}
            onDone={() => setOpen(false)}
            onCancel={() => setOpen(false)}
            extraFooter={extraFooter}
          >
            {children}
          </ModalFormBody>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Compact single-click action form (delete/archive/status toggles) with optional confirmation. */
export function InlineAction({
  action,
  fields = {},
  children,
  confirm,
  variant = "ghost",
  size = "sm",
  className,
  title,
  label,
  hidden = true,
  successRedirect,
  onSuccess,
}: {
  action: Action;
  fields?: Record<string, string | number | undefined>;
  children: React.ReactNode;
  confirm?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  /** Accessible name for icon-only buttons. Falls back to title. */
  label?: string;
  className?: string;
  title?: string;
  hidden?: boolean;
  successRedirect?: string;
  onSuccess?: () => void;
}) {
  const [state, formAction] = useActionState(action, null);
  const last = useRef<ActionState>(null);
  useEffect(() => {
    if (!state || state === last.current) return;
    last.current = state;
    if (state.ok) {
      toast.success(state.message ?? "Амжилттай.");
      if (successRedirect) window.location.assign(successRedirect);
      onSuccess?.();
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state, successRedirect, onSuccess]);

  return (
    <form
      action={formAction}
      className={cn("inline", hidden ? "inline-flex" : "")}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) =>
        v === undefined ? null : <input key={k} type="hidden" name={k} value={String(v)} />,
      )}
      <button type="submit" title={title ?? label} aria-label={label ?? title} className={cn(buttonVariants({ variant, size }), className)}>
        {children}
      </button>
    </form>
  );
}

/** Inline (non-dialog) server-action form with inline success/error feedback. */
export function StandaloneForm({
  action,
  children,
  submitLabel = "Хадгалах",
  pendingText,
  submitVariant = "primary",
  submitClassName,
  footerClassName,
  footer,
}: {
  action: Action;
  children: React.ReactNode;
  submitLabel?: string;
  pendingText?: string;
  submitVariant?: ButtonProps["variant"];
  submitClassName?: string;
  footerClassName?: string;
  footer?: React.ReactNode;
}) {
  const [state, formAction] = useActionState(action, null);
  const last = useRef<ActionState>(null);
  useEffect(() => {
    if (!state || state === last.current) return;
    last.current = state;
    if (state.ok) toast.success(state.message ?? "Амжилттай хадгалагдлаа.");
    else if (state.error) toast.error(state.error);
  }, [state]);
  return (
    <form action={formAction} className="space-y-4">
      <StateFeedback state={state} />
      {children}
      <div className={cn("flex flex-wrap items-center justify-end gap-2 pt-1", footerClassName)}>
        {footer}
        <SubmitButton variant={submitVariant} className={submitClassName} pendingText={pendingText}>
          {submitLabel}
        </SubmitButton>
      </div>
    </form>
  );
}

/** Copy-to-clipboard button used for temporary passwords and links. */
export function CopyButton({ text, label = "Хуулах" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-slate-600 transition hover:bg-slate-50"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          toast.success("Хуулагдлаа.");
          setTimeout(() => setCopied(false), 1800);
        } catch {
          toast.error("Хуулах боломжгүй байна.");
        }
      }}
    >
      {copied ? "Хуулагдсан" : label}
    </button>
  );
}
