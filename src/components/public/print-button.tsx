"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label = "Хэвлэх / PDF болгон хадгалах" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex h-10 items-center gap-2 rounded-xl bg-brand-dark px-4 text-[13px] font-semibold text-white transition hover:bg-brand-deeper"
    >
      <Printer className="h-4 w-4" /> {label}
    </button>
  );
}
