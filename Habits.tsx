import { useMemo, useState } from "react";
import { Flame } from "lucide-react";
import { Card, StatCard } from "../components/ui.tsx";
import { HoursBar } from "../components/Charts.tsx";
import { useApp } from "../store.tsx";
import { dayKey } from "../lib/model.ts";
import { addDays } from "../lib/planner.ts";
import { habitStats, hoursByDay, hoursSeries } from "../lib/stats.ts";

export default function Habits() {
  const { sessions, tasks, attempts, activeExam: exam } = useApp(); const today = dayKey(new Date()); const [mode, setMode] = useState<"week" | "month" | "year">("week");
  const mineT = useMemo(() => tasks.filter((t) => !exam || t.examId === exam.id), [tasks, exam]);
  const mineA = useMemo(() => attempts.filter((a) => !exam || a.examId === exam.id), [attempts, exam]);
  const h = useMemo(() => habitStats(sessions, mineT, mineA, today), [sessions, mineT, mineA, today]);
  const by = useMemo(() => hoursByDay(sessions), [sessions]);
  const series = useMemo(() => hoursSeries(sessions, mode, today), [sessions, mode, today]);
  const weeks = 20; const start = addDays(today, -(weeks * 7 - 1) - ((new Date(today + "T00:00:00").getDay() + 6) % 7) + 0);
  const cells = Array.from({ length: weeks * 7 + 6 }, (_, i) => addDays(start, i)).filter((d) => d <= today);
  const shade = (hrs: number) => (hrs <= 0 ? "bg-line/40" : hrs < 0.5 ? "bg-cyan/30" : hrs < 1.5 ? "bg-cyan/60" : "bg-cyan");
  return (
    <div className="space-y-5">
      <div><h1 className="flex items-center gap-2 text-2xl font-bold"><Flame className="text-warn" /> Habit Tracker</h1><p className="text-sm text-muted">Built from your real study time (planner tasks you mark Done and tests you finish).</p></div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<Flame size={20} />} label="Current streak" value={`${h.streak} day${h.streak === 1 ? "" : "s"}`} hint={`Longest ${h.longest}`} />
        <StatCard icon={<span className="text-sm font-bold">30d</span>} label="Consistency (30 days)" value={`${h.consistency30}%`} hint="Days you studied" />
        <StatCard icon={<span className="text-sm font-bold">h</span>} label="Total study hours" value={h.totalHours.toFixed(1)} />
        <StatCard icon={<span className="text-sm font-bold">✓</span>} label="Tasks completed" value={h.tasksDone} hint={`${h.mocks} mock test${h.mocks === 1 ? "" : "s"} taken`} />
      </div>
      <Card className="space-y-3"><div className="flex items-center justify-between"><h2 className="font-semibold">Study hours</h2>
        <div className="flex gap-1">{(["week", "month", "year"] as const).map((m) => <button key={m} className={`btn !px-2.5 !py-1 text-xs ${mode === m ? "btn-primary" : ""}`} onClick={() => setMode(m)}>{m === "week" ? "7 days" : m === "month" ? "30 days" : "12 months"}</button>)}</div></div>
        <HoursBar data={series} />{by.size === 0 && <p className="text-xs text-muted">No study time recorded yet. Press Done on a planner task or finish a practice test.</p>}</Card>
      <Card className="space-y-2"><h2 className="font-semibold">Last 20 weeks</h2>
        <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1" role="img" aria-label="Study heatmap">{cells.map((d) => <div key={d} title={`${d}: ${(by.get(d) ?? 0).toFixed(1)} h`} className={`h-3.5 w-3.5 rounded-sm ${shade(by.get(d) ?? 0)}`} />)}</div>
        <p className="text-xs text-muted">Darker = more hours that day.</p></Card>
      <Card><h2 className="mb-2 font-semibold">Revision habit</h2>
        {h.revisionRate === null ? <p className="text-sm text-muted">No revisions have fallen due yet.</p> : <p className="text-sm">You completed <b>{h.revisionDone}</b> of <b>{h.revisionDue}</b> revisions that were due (<b>{h.revisionRate}%</b>).</p>}</Card>
    </div>
  );
}
