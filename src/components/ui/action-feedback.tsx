"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import type { ActionState } from "@/lib/action-state";

/** Shows a toast once per server-action response. */
export function useActionToast(
  state: ActionState,
  opts?: { onSuccess?: (state: NonNullable<ActionState>) => void; successMessage?: string },
) {
  const last = useRef<ActionState>(null);
  const { onSuccess, successMessage } = opts ?? {};
  useEffect(() => {
    if (!state || state === last.current) return;
    last.current = state;
    if (state.ok) {
      toast.success(successMessage ?? state.message ?? "Амжилттай хийгдлээ.");
      onSuccess?.(state);
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state, onSuccess, successMessage]);
}

export function FormFeedback({ state }: { state: ActionState }) {
  if (!state) return null;
  if (state.ok) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-800">
        {state.message ?? "Амжилттай хийгдлээ."}
      </div>
    );
  }
  if (state.error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] font-medium text-rose-700">
        {state.error}
      </div>
    );
  }
  return null;
}

export function ToastViewport() {
  return (
    <div aria-live="polite" />
  );
}
