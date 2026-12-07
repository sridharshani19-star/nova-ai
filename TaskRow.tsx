import { useState } from "react";
import { Check, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useApp } from "../store.tsx";
import { deleteTask, moveTask, setTaskDone, updateTask } from "../lib/actions.ts";
import { dayKey } from "../lib/model.ts";
import type { Task, TaskKind } from "../lib/planner.ts";

export const KIND_STYLE: Record<TaskKind, { label: string; text: string; dot: string }> = {
  learn: { label: "Study", text: "text-cyan", dot: "bg-cyan" }, revision: { label: "Revision", text: "text-violet", dot: "bg-violet" },
  mock: { label: "Mock test", text: "text-royal", dot: "bg-royal" }, custom: { label: "Your task", text: "text-teal", dot: "bg-teal" },
};

export function TaskRow({ t, compact = false }: { t: Task; compact?: boolean }) {
  const { exams } = useApp(); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const k = KIND_STYLE[t.kind], overdue = t.status !== "done" && t.date < dayKey(new Date());
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setErr(""); try { await f(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return (
    <li className="rounded-xl border border-line p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`h-2 w-2 shrink-0 rounded-full ${t.status === "done" ? "bg-good" : overdue ? "bg-bad" : k.dot}`} />
        <div className="min-w-0 basis-[calc(100%-1.5rem)] sm:flex-1 sm:basis-0">
          <div className={`text-sm ${t.status === "done" ? "text-muted line-through" : ""}`}>{t.title}</div>
          <div className="text-xs text-muted"><span className={k.text}>{k.label}</span> · {t.minutes} min{overdue && <span className="text-bad"> · overdue</span>}{t.status === "done" && <span className="text-good"> · done</span>}</div>
        </div>
        {t.status === "done"
          ? <button disabled={busy} className="btn !px-2.5 !py-1.5 text-xs" onClick={() => run(() => setTaskDone(t, false))}><RotateCcw size={13} /> Undo</button>
          : <button disabled={busy} className="btn btn-primary !px-2.5 !py-1.5 text-xs" onClick={() => run(() => setTaskDone(t, true, exams.find((e) => e.id === t.examId)))}><Check size={13} /> Done</button>}
        {!compact && <>
          <input type="date" aria-label="Move to date" className="input !w-auto !py-1 text-xs" value={t.date} onChange={(e) => e.target.value && run(() => moveTask(t.id, e.target.value))} />
          <button disabled={busy} className="btn !p-1.5" aria-label="Edit task" onClick={() => { const n = prompt("Task name", t.title)?.trim(); if (!n) return; const m = Number(prompt("Minutes", String(t.minutes))); run(() => updateTask(t.id, { title: n, ...(m > 0 && { minutes: m }) })); }}><Pencil size={13} /></button>
          <button disabled={busy} className="btn btn-danger !p-1.5" aria-label="Delete task" onClick={() => run(() => deleteTask(t))}><Trash2 size={13} /></button>
        </>}
      </div>
      {err && <p role="alert" className="mt-1 text-xs text-bad">{err}</p>}
    </li>
  );
}
