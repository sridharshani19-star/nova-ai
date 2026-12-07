import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { reminderFiresOn } from "../lib/reminders.ts";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "../components/ui.tsx";
import { TaskRow, KIND_STYLE } from "../components/TaskRow.tsx";
import { AddTask } from "../components/AddTask.tsx";
import { useApp } from "../store.tsx";
import { dayKey } from "../lib/model.ts";
import { parseDay } from "../lib/planner.ts";

export default function Calendar() {
  const { activeExam: exam, tasks, reminders } = useApp(); const [sp] = useSearchParams(); const mp = /^\d{4}-\d{2}$/.test(sp.get("m") ?? "") ? sp.get("m")! : null;
  const now = new Date(), today = dayKey(now);
  const [ym, setYm] = useState(mp ? { y: Number(mp.slice(0, 4)), m: Number(mp.slice(5)) - 1 } : { y: now.getFullYear(), m: now.getMonth() });
  const [sel, setSel] = useState(mp ? `${mp}-01` : today);
  const mine = useMemo(() => tasks.filter((t) => exam && t.examId === exam.id), [tasks, exam]);
  const byDay = useMemo(() => { const m = new Map<string, typeof mine>(); for (const t of mine) m.set(t.date, [...(m.get(t.date) ?? []), t]); return m; }, [mine]);
  if (!exam) return <Card className="mx-auto mt-10 max-w-md text-center"><h1 className="text-xl font-bold">No active examination</h1><Link className="btn btn-primary mt-4 inline-flex" to="/exams">Go to examinations</Link></Card>;
  const dim = new Date(ym.y, ym.m + 1, 0).getDate(), offset = (new Date(ym.y, ym.m, 1).getDay() + 6) % 7;
  const key = (d: number) => dayKey(new Date(ym.y, ym.m, d));
  const go = (n: number) => { const d = new Date(ym.y, ym.m + n, 1); setYm({ y: d.getFullYear(), m: d.getMonth() }); };
  const items = byDay.get(sel) ?? []; const rems = reminders.filter((r) => reminderFiresOn(r, sel));
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold">Monthly Calendar</h1><p className="text-sm text-muted">{exam.name}. Dates come from your study plan. Reminders arrive in a later phase.</p></div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <button className="btn !p-2" aria-label="Previous month" onClick={() => go(-1)}><ChevronLeft size={16} /></button>
            <h2 className="font-semibold">{new Date(ym.y, ym.m, 1).toLocaleString("en", { month: "long", year: "numeric" })}</h2>
            <button className="btn !p-2" aria-label="Next month" onClick={() => go(1)}><ChevronRight size={16} /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => <div key={x} className="text-muted">{x}</div>)}
            {Array.from({ length: offset }).map((_, i) => <div key={"b" + i} />)}
            {Array.from({ length: dim }, (_, i) => i + 1).map((d) => {
              const k = key(d), ts = byDay.get(k) ?? [], isExam = k === exam.examDate;
              const kinds = [...new Set(ts.map((t) => t.kind))];
              return (
                <button key={d} onClick={() => setSel(k)} aria-label={`${k}${ts.length ? `, ${ts.length} tasks` : ""}${isExam ? ", exam day" : ""}`}
                  className={`min-h-14 rounded-lg border p-1 text-left ${sel === k ? "border-cyan" : "border-line"} ${k === today ? "bg-cyan/10" : ""} ${isExam ? "!border-warn bg-warn/15" : ""}`}>
                  <div className={`text-xs ${k === today ? "font-bold text-cyan" : ""}`}>{d}</div>
                  {isExam && <div className="text-[10px] font-semibold text-warn">EXAM</div>}
                  <div className="mt-1 flex flex-wrap gap-0.5">{kinds.map((kd) => <span key={kd} className={`h-1.5 w-1.5 rounded-full ${KIND_STYLE[kd].dot}`} />)}
                    {ts.length > 0 && ts.every((t) => t.status === "done") && <span className="text-[10px] text-good">✓</span>}
                    {reminders.some((r) => reminderFiresOn(r, k)) && <span className="h-1.5 w-1.5 rounded-full bg-warn" />}
                    {ts.some((t) => t.status !== "done" && k < today) && <span className="h-1.5 w-1.5 rounded-full bg-bad" />}</div>
                </button>);
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted">
            {Object.values(KIND_STYLE).map((k) => <span key={k.label} className="flex items-center gap-1"><span className={`h-2 w-2 rounded-full ${k.dot}`} />{k.label}</span>)}
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-warn" />Reminder</span><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-bad" />Overdue</span><span className="flex items-center gap-1"><span className="text-good">✓</span>All done</span><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-warn" />Exam day</span>
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">{parseDay(sel).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })}</h2>
          {rems.length > 0 && <ul className="mb-2 space-y-1 text-xs">{rems.map((r) => <li key={r.id} className="rounded-lg border border-warn/50 px-2 py-1 text-warn">🔔 {r.time} · {r.title}</li>)}</ul>}
          {items.length ? <ul className="space-y-2">{items.map((t) => <TaskRow key={t.id} t={t} />)}</ul> : <p className="text-sm text-muted">Nothing planned for this date.{mine.length === 0 && <> <Link className="underline" to="/planner">Generate a plan</Link></>}</p>}
          <AddTask examId={exam.id} date={sel} />
        </Card>
      </div>
    </div>
  );
}
