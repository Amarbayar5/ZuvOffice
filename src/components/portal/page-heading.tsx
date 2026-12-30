import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/**
 * Server-safe page heading for portal pages.
 * Kept outside `portal-shell.tsx` (a client component) so icon components are
 * rendered on the server instead of being serialized across the RSC boundary.
 */
export function PageHeading({
  title,
  description,
  actions,
  icon: Icon,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3.5">
        {Icon && (
          <span className="mt-0.5 hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-deeper text-brand-lime sm:flex">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div>
          <h1 className="font-display text-[24px] font-extrabold tracking-tight text-brand-deeper sm:text-[28px]">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-slate-500">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
