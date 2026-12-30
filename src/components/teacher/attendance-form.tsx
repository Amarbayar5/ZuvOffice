"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Save, StickyNote, Users } from "lucide-react";
import { saveAttendanceAction } from "@/app/actions/teacher";
import type { ActionState } from "@/lib/action-state";
import { ATTENDANCE_LABELS, ATTENDANCE_COLORS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { SubmitButton } from "@/components/ui/submit-button";
import { StateFeedback } from "@/components/portal/action-form";

type RosterRow = {
  studentId: string;
  name: string;
  code: string;
  grade: string;
  initialStatus: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";
  initialNote: string;
  initialNoteVisible: boolean;
};

type Entry = { status: RosterRow["initialStatus"]; note: string; noteVisible: boolean };

const STATUSES: RosterRow["initialStatus"][] = ["PRESENT", "LATE", "ABSENT", "EXCUSED"];

export function AttendanceForm({
  classId,
  date,
  className,
  initialTopic,
  roster,
  existingSession,
}: {
  classId: string;
  date: string;
  className: string;
  initialTopic: string;
  roster: RosterRow[];
  existingSession: boolean;
}) {
  const [state, formAction] = useActionState(saveAttendanceAction, null);
  const [topic, setTopic] = useState(initialTopic);
  const [entries, setEntries] = useState<Record<string, Entry>>(() =>
    Object.fromEntries(roster.map((r) => [r.studentId, { status: r.initialStatus, note: r.initialNote, noteVisible: r.initialNoteVisible }])),
  );
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(roster.filter((r) => r.initialNote).map((r) => [r.studentId, true])),
  );
  const lastState = useRef<ActionState>(null);

  useEffect(() => {
    if (!state || state === lastState.current) return;
    lastState.current = state;
    if (state.ok) toast.success(state.message ?? "Ирц хадгалагдлаа.");
    else if (state.error) toast.error(state.error);
  }, [state]);

  const summary = useMemo(() => {
    const counts = { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 };
    for (const r of roster) counts[entries[r.studentId]?.status ?? "PRESENT"]++;
    return counts;
  }, [entries, roster]);

  function setStatus(studentId: string, status: Entry["status"]) {
    setEntries((prev) => ({ ...prev, [studentId]: { ...(prev[studentId] ?? { note: "", noteVisible: false }), status } }));
  }
  function setNote(studentId: string, note: string) {
    setEntries((prev) => ({ ...prev, [studentId]: { ...(prev[studentId] ?? { status: "PRESENT", noteVisible: false }), note } }));
  }
  function setNoteVisible(studentId: string, noteVisible: boolean) {
    setEntries((prev) => ({ ...prev, [studentId]: { ...(prev[studentId] ?? { status: "PRESENT", note: "" }), noteVisible } }));
  }
  function markAll(status: Entry["status"]) {
    setEntries((prev) => Object.fromEntries(roster.map((r) => [r.studentId, { ...(prev[r.studentId] ?? { note: "", noteVisible: false }), status }])));
  }

  const payload = JSON.stringify(
    roster.map((r) => ({
      studentId: r.studentId,
      status: entries[r.studentId]?.status ?? "PRESENT",
      note: (entries[r.studentId]?.note ?? "").trim(),
      noteVisible: Boolean(entries[r.studentId]?.noteVisible),
    })),
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="entries" value={payload} />
      <StateFeedback state={state} />

      <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <label htmlFor="attendance-topic" className="field-label">Хичээлийн сэдэв (сонголтоор)</label>
          <input
            id="attendance-topic"
            name="topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={200}
            placeholder={`Жишээ: ${className} — шинэ сэдэв, давтлага`}
            className="input-base"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11.5px] text-slate-400">Бүгдийг:</span>
          {STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => markAll(st)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              {ATTENDANCE_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STATUSES.map((st) => (
          <div key={st} className={cn("rounded-xl border px-3 py-2", ATTENDANCE_COLORS[st])}>
            <p className="text-[10.5px] font-bold uppercase tracking-wider opacity-70">{ATTENDANCE_LABELS[st]}</p>
            <p className="text-[20px] font-extrabold leading-tight tabular-nums">{summary[st]}</p>
          </div>
        ))}
      </div>

      {roster.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm text-slate-500">Энэ бүлэгт идэвхтэй сурагч байхгүй байна. Эхлээд захиргаанаас сурагч нэмүүлнэ үү.</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {roster.map((r, idx) => {
            const e = entries[r.studentId] ?? { status: "PRESENT", note: "", noteVisible: false };
            const showNote = openNotes[r.studentId] || e.note.length > 0;
            return (
              <li key={r.studentId} className={cn("rounded-2xl border bg-white p-3.5 transition sm:p-4", e.status === "ABSENT" ? "border-rose-200" : e.status === "LATE" ? "border-amber-200" : e.status === "EXCUSED" ? "border-sky-200" : "border-slate-200/80")}>
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-500">{idx + 1}</span>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-slate-800">{r.name}</p>
                      <p className="text-[11px] text-slate-400">{r.grade} · {r.code}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex rounded-xl bg-slate-100 p-1" role="group" aria-label={`${r.name} — ирцийн төлөв`}>
                      {STATUSES.map((st) => {
                        const active = e.status === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setStatus(r.studentId, st)}
                            aria-pressed={active}
                            className={cn(
                              "rounded-lg px-2.5 py-1.5 text-[12px] font-bold transition sm:px-3",
                              active
                                ? st === "PRESENT"
                                  ? "bg-emerald-600 text-white shadow-sm"
                                  : st === "LATE"
                                    ? "bg-amber-500 text-white shadow-sm"
                                    : st === "ABSENT"
                                      ? "bg-rose-600 text-white shadow-sm"
                                      : "bg-sky-600 text-white shadow-sm"
                                : "text-slate-500 hover:text-slate-800",
                            )}
                          >
                            {ATTENDANCE_LABELS[st]}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => setOpenNotes((prev) => ({ ...prev, [r.studentId]: !showNote }))}
                      className={cn(
                        "inline-flex h-9 w-9 items-center justify-center rounded-xl border transition",
                        showNote ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-slate-600",
                      )}
                      title="Тэмдэглэл"
                      aria-label={`${r.name} — тэмдэглэл`}
                    >
                      <StickyNote className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {showNote && (
                  <div className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-[1fr_auto] sm:items-center">
                    <input
                      type="text"
                      value={e.note}
                      onChange={(ev) => setNote(r.studentId, ev.target.value)}
                      maxLength={300}
                      placeholder="Тэмдэглэл (жишээ: өвчтэй, эмнэлэгт явсан, 10 минутын дараа ирсэн)"
                      className="input-base h-9 text-[12.5px]"
                      aria-label={`${r.name} — тэмдэглэл`}
                    />
                    <label className="inline-flex items-center gap-2 text-[12px] text-slate-600">
                      <input
                        type="checkbox"
                        checked={e.noteVisible}
                        onChange={(ev) => setNoteVisible(r.studentId, ev.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      Сурагчид харагдуулах
                    </label>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-emerald-50/50 px-4 py-3">
        <p className="text-[12px] leading-relaxed text-slate-500">
          {existingSession
            ? "Энэ өдрийн ирц аль хэдийн бүртгэгдсэн байна. Өөрчлөлт хийвэл түүх болон аудит бүртгэлд үлдэж, сурагчид мэдэгдэл очно."
            : "Ирцийг хадгалахад тухайн өдрийн бүртгэл үүсч, сурагчдын ирцийн хуудаст харагдана."}
        </p>
        <SubmitButton pendingText="Хадгалж байна..." disabled={roster.length === 0} className="h-10 px-5">
          {existingSession ? <CheckCircle2 className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          {existingSession ? "Өөрчлөлт хадгалах" : "Ирц хадгалах"}
        </SubmitButton>
      </div>
    </form>
  );
}
