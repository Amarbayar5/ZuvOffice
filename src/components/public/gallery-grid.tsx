"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type GalleryEntry = { id: string; title: string; description: string | null; imageUrl: string };

export function GalleryGrid({ items }: { items: GalleryEntry[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const active = index !== null ? items[index] : null;

  return (
    <>
      <div className="grid auto-rows-[190px] grid-cols-2 gap-3 sm:auto-rows-[220px] sm:gap-4 lg:grid-cols-4 lg:auto-rows-[200px]">
        {items.map((item, i) => {
          const featured = i === 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setIndex(i)}
              className={cn(
                "group relative overflow-hidden rounded-[22px] bg-emerald-950 text-left shadow-soft outline-none ring-emerald-500 transition focus-visible:ring-2 sm:rounded-[26px]",
                featured && "col-span-2 row-span-2",
                !featured && i === 3 && "col-span-2 lg:col-span-1",
              )}
              aria-label={`${item.title} — томруулж харах`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.imageUrl}
                alt={item.title}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-brand-deeper/85 via-brand-deeper/10 to-transparent opacity-80 transition group-hover:opacity-95" />
              <span className="absolute right-3 top-3 inline-flex h-8 w-8 translate-y-1 items-center justify-center rounded-full bg-white/15 text-white opacity-0 backdrop-blur transition group-hover:translate-y-0 group-hover:opacity-100">
                <Expand className="h-3.5 w-3.5" />
              </span>
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                <p className={cn("font-display font-bold leading-snug text-white", featured ? "text-xl sm:text-2xl" : "text-[14px] sm:text-[15px]")}>
                  {item.title}
                </p>
                {item.description && featured && (
                  <p className="mt-1.5 max-w-sm text-[13px] text-white/70">{item.description}</p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <Dialog open={index !== null} onOpenChange={(open) => !open && setIndex(null)}>
        {active && (
          <DialogContent title={active.title} description={active.description ?? undefined} size="xl" className="bg-brand-deeper p-3 text-white sm:p-4">
            <div className="relative mt-1 overflow-hidden rounded-2xl bg-black/20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={active.imageUrl} alt={active.title} className="max-h-[70vh] w-full object-contain" />
              {items.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setIndex((index! - 1 + items.length) % items.length)}
                    className="absolute left-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-brand-deeper shadow-lg transition hover:bg-white"
                    aria-label="Өмнөх зураг"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIndex((index! + 1) % items.length)}
                    className="absolute right-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-brand-deeper shadow-lg transition hover:bg-white"
                    aria-label="Дараагийн зураг"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
            <div className="flex items-center justify-between px-2 pb-1 pt-3 text-[12px] text-emerald-50/60">
              <span>{index! + 1} / {items.length}</span>
              <DialogClose className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-white/10 hover:text-white">
                <X className="h-3.5 w-3.5" /> Хаах
              </DialogClose>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
