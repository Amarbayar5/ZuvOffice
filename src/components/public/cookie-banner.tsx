"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Cookie, Settings2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "zuv_cookie_consent_v1";

type Prefs = { necessary: true; analytics: boolean; version: 1; savedAt: string };

export function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  async function save(prefs: Prefs) {
    setSaving(true);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      await fetch("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analytics: prefs.analytics, necessary: true }),
      }).catch(() => undefined);
    } finally {
      setSaving(false);
      setVisible(false);
    }
  }

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[70] p-3 sm:p-5">
      <div
        role="dialog"
        aria-label="Cookie зөвшөөрөл"
        className="mx-auto max-w-4xl rounded-3xl border border-emerald-950/10 bg-white/95 p-5 shadow-float backdrop-blur-xl sm:p-6"
      >
        <div className="flex items-start gap-4">
          <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 sm:flex">
            <Cookie className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-[16px] font-bold text-brand-deeper">Бид cookie ашигладаг</h3>
              <button
                type="button"
                onClick={() => save({ necessary: true, analytics: false, version: 1, savedAt: new Date().toISOString() })}
                className="-mr-1 -mt-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
                aria-label="Хаах ба зөвхөн шаардлагатайг зөвшөөрөх"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
              Сайтын үндсэн ажиллагаанд шаардлагатай cookie-г ашигладаг. Нэмэлт аналитик cookie-г зөвхөн
              таны зөвшөөрсний дараа л идэвхжүүлнэ.{" "}
              <Link href="/cookies" className="font-semibold text-emerald-700 underline-offset-2 hover:underline">
                Cookie бодлого
              </Link>
            </p>

            {customize && (
              <div className="mt-4 space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <label className="flex items-center justify-between gap-4 text-[13px]">
                  <span>
                    <span className="font-semibold text-slate-800">Шаардлагатай cookie</span>
                    <span className="block text-xs text-slate-500">Нэвтрэх сесс, аюулгүй байдал, хэлний тохиргоо.</span>
                  </span>
                  <input type="checkbox" checked disabled className="h-4 w-4 accent-emerald-700" aria-label="Шаардлагатай, үргэлж идэвхтэй" />
                </label>
                <label className="flex items-center justify-between gap-4 text-[13px]">
                  <span>
                    <span className="font-semibold text-slate-800">Аналитик cookie</span>
                    <span className="block text-xs text-slate-500">Сайтын ашиглалтыг ерөнхий түвшинд ойлгоход тусална.</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={analytics}
                    onChange={(e) => setAnalytics(e.target.checked)}
                    className="h-4 w-4 accent-emerald-700"
                  />
                </label>
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="primary"
                disabled={saving}
                onClick={() => save({ necessary: true, analytics: true, version: 1, savedAt: new Date().toISOString() })}
              >
                Бүгдийг зөвшөөрөх
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={() => save({ necessary: true, analytics: false, version: 1, savedAt: new Date().toISOString() })}
              >
                Зөвхөн шаардлагатай
              </Button>
              {!customize ? (
                <Button size="sm" variant="ghost" onClick={() => setCustomize(true)}>
                  <Settings2 className="h-3.5 w-3.5" /> Тохируулах
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={saving}
                  onClick={() => save({ necessary: true, analytics, version: 1, savedAt: new Date().toISOString() })}
                >
                  Сонголтоо хадгалах
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
