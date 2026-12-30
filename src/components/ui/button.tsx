import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-55 active:scale-[0.98]",
  {
    variants: {
      variant: {
        primary:
          "bg-brand-dark text-white shadow-[0_10px_24px_-12px_rgba(6,62,48,0.65)] hover:bg-brand-deeper",
        emerald: "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700",
        mint: "bg-brand-mint text-brand-deeper hover:bg-emerald-200",
        lime: "bg-brand-lime text-brand-deeper hover:bg-[#c9e75b]",
        outline:
          "border border-emerald-900/15 bg-white text-brand-deeper hover:border-emerald-700/30 hover:bg-emerald-50/60",
        secondary: "bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
        ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
        danger: "bg-rose-600 text-white shadow-sm hover:bg-rose-700",
        "danger-soft": "bg-rose-50 text-rose-700 hover:bg-rose-100",
        white: "bg-white text-brand-dark shadow-sm hover:bg-emerald-50",
        link: "h-auto rounded-md p-0 text-emerald-700 underline-offset-4 hover:underline",
      },
      size: {
        xs: "h-8 rounded-lg px-2.5 text-xs",
        sm: "h-9 rounded-lg px-3.5 text-[13px]",
        md: "h-11 px-5",
        lg: "h-12 rounded-[14px] px-6 text-[15px]",
        icon: "h-10 w-10 p-0",
        "icon-sm": "h-8 w-8 rounded-lg p-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
