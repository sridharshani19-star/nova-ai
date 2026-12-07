import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "../components/ui.tsx";
import { NoExam } from "../components/NoExam.tsx";
import { KIND_STYLE } from "../components/TaskRow.tsx";
import { useApp } from "../store.tsx";
import { dayKey } from "../lib/model.ts";
import { reminderFiresOn } from "../lib/reminders.ts";

export default function YearlyCalendar() {
  const { activeExam: exam, tasks, reminders } = useApp(); const now = new Date(), today = dayKey(now); const [year, setYear] = useState(now.getFullYear());
  const mine = useMemo(() => tasks.filter((t) => exam && t.examId === exam.id), [tasks, exam]);
  const y = useMemo(() => {
    const byDay = new Map<string, typeof mine>(); for (const t of mine) byDay.set(t.date, [...(byDay.get(t.date) ?? []), t]);
    const inYear = mine.filter((t) => t.date.startsWith(String(year))), done = inYear.filter((t) => t.status === "done").length;
    const dates = mine.map((t) => t.date).sort(); const mocks = mine.filter((t) => t.kind === "mock").map((t) => t.date).sort();
    return { byDay, total: inYear.length, done, first: dates[0], last: dates.at(-1), mocks, inYear };
  }, [mine, year]);
  if (!exam) return <NoExam what="the yearly calendar" />;
  const milestones = [exam.examDate && { date: exam.examDate, label: `${exam.name} examination` }, y.first && { date: y.first, label: "Study plan starts" }, y.last && { date: y.last, label: "Last planned task" }, ...y.mocks.slice(0, 3).map((d) => ({ date: d, label: "Mock test" }))]
    .filter((m): m is { date: string; label: string } => !!m && m.date.startsWith(String(year))).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">Yearly Calendar</h1><p className="text-sm text-muted">{exam.name}. Click a month to open it with full details.</p></div>
        <div className="flex items-center gap-2"><button className="btn !p-2" aria-label="Previous year" onClick={() => setYear(year - 1)}><ChevronLeft size={16} /></button><span className="w-16 text-center text-lg font-semibold">{year}</span><button className="btn !p-2" aria-label="Next year" onClick={() => setYear(year + 1)}><ChevronRight size={16} /></button></div></div>
      <div className="grid gap-4 md:grid-cols-3"><Card className="!p-4"><div className="text-xs text-muted">Annual progress</div><div className="text-2xl font-bold">{y.total ? Math.round((y.done / y.total) * 100) : 0}%</div><div className="text-xs text-muted">{y.done} of {y.total} planned tasks done in {year}</div></Card>
        <Card className="md:col-span-2 !p-4"><div className="mb-1 text-xs text-muted">Milestones in {year}</div>{milestones.length ? <ul className="text-sm">{milestones.map((m, i) => <li key={i}>{m.date} · {m.label}</li>)}</ul> : <p className="text-sm text-muted">None yet. Set an exam date and generate a plan.</p>}</Card></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 12 }, (_, m) => {
        const dim = new Date(year, m + 1, 0).getDate(), off = (new Date(year, m, 1).getDay() + 6) % 7, pre = `${year}-${String(m + 1).padStart(2, "0")}`;
        const mt = y.inYear.filter((t) => t.date.startsWith(pre)), pct = mt.length ? Math.round((mt.filter((t) => t.status === "done").length / mt.length) * 100) : null;
        return (
          <Link key={m} to={`/calendar?m=${pre}`} className="glass glass-hover block p-3" aria-label={`${new Date(year, m, 1).toLocaleString("en", { month: "long" })} ${year}`}>
            <div className="mb-2 flex items-center justify-between"><span className="font-semibold">{new Date(year, m, 1).toLocaleString("en", { month: "long" })}</span><span className="chip">{pct === null ? "no tasks" : `${pct}% done`}</span></div>
            <div className="grid grid-cols-7 gap-0.5 text-center text-[10px]">
              {["M", "T", "W", "T", "F", "S", "S"].map((x, i) => <div key={i} className="text-muted">{x}</div>)}{Array.from({ length: off }).map((_, i) => <div key={"b" + i} />)}
              {Array.from({ length: dim }, (_, i) => { const k = `${pre}-${String(i + 1).padStart(2, "0")}`, ts = y.byDay.get(k) ?? [], isExam = k === exam.examDate, rem = reminders.some((r) => reminderFiresOn(r, k) && r.repeat === "none");
                return <div key={k} className={`rounded py-0.5 ${k === today ? "bg-cyan/20 font-bold text-cyan" : ""} ${isExam ? "bg-warn/40 font-bold" : ""}`}>{i + 1}<div className="mx-auto flex h-1 justify-center gap-px">{[...new Set(ts.map((t) => t.kind))].slice(0, 3).map((kd) => <span key={kd} className={`h-1 w-1 rounded-full ${KIND_STYLE[kd].dot}`} />)}{rem && <span className="h-1 w-1 rounded-full bg-warn" />}</div></div>; })}
            </div></Link>); })}</div>
      <p className="text-xs text-muted">Dots: cyan study · violet revision · blue mock test · teal your tasks · orange reminder. Orange date = examination.</p>
    </div>
  );
}
