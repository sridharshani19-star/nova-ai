import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CalendarRange, Wand2 } from "lucide-react";
import { Card, Empty } from "../components/ui.tsx";
import { TaskRow } from "../components/TaskRow.tsx";
import { AddTask } from "../components/AddTask.tsx";
import { useApp } from "../store.tsx";
import { generatePlan } from "../lib/actions.ts";
import { dayKey } from "../lib/model.ts";
import { addDays, defaultSettings, parseDay, type PlanResult, type PlanSettings } from "../lib/planner.ts";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function Planner() {
  const { activeExam: exam, profile, plans, tasks } = useApp();
  const [s, setS] = useState<PlanSettings>(defaultSettings(profile?.dailyTargetMin ?? 120));
  const [res, setRes] = useState<PlanResult | null>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const saved = exam ? plans[exam.id] : undefined;
  useEffect(() => { if (saved) setS(saved); }, [saved, exam?.id]);
  const today = dayKey(new Date());
  const mine = useMemo(() => tasks.filter((t) => exam && t.examId === exam.id), [tasks, exam]);
  const view = useMemo(() => {
    const end = addDays(today, 6), by = (a: string, b: string) => a.localeCompare(b);
    return { overdue: mine.filter((t) => t.status !== "done" && t.date < today).sort((a, b) => by(a.date, b.date)),
      days: Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => ({ d, items: mine.filter((t) => t.date === d) })).filter((x) => x.items.length || x.d === today),
      later: mine.filter((t) => t.date > end && t.status !== "done").length };
  }, [mine, today]);

  if (!exam) return <Card className="mx-auto mt-10 max-w-md text-center"><h1 className="text-xl font-bold">No active examination</h1><p className="mt-2 text-sm text-muted">Create an examination and add topics first.</p><Link className="btn btn-primary mt-4 inline-flex" to="/exams">Go to examinations</Link></Card>;
  const num = (k: keyof PlanSettings) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: Math.max(0, Number(e.target.value)) });
  const generate = async () => {
    if (mine.some((t) => t.status === "pending" && t.kind !== "custom" && t.date >= today) && !confirm("This replaces your upcoming planned tasks with a new plan. Completed tasks and your own tasks stay. Continue?")) return;
    setBusy(true); setErr(""); setRes(null);
    try { const r = await generatePlan(exam, s, tasks); if (r.error) setErr(r.error); else setRes(r); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };

  return (
    <div className="space-y-5">
      <div><h1 className="flex items-center gap-2 text-2xl font-bold"><CalendarRange className="text-cyan" /> Study Planner</h1>
        <p className="text-sm text-muted">{exam.name}{exam.examDate ? ` · exam on ${exam.examDate}` : ""}. Built with fixed rules from your syllabus, priorities and available time. No AI is used.</p></div>

      <Card className="space-y-4">
        <h2 className="font-semibold">Your available time</h2>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">{DAYS.map((d, i) => (
          <div key={d}><label className="label" htmlFor={"wd" + i}>{d}</label>
            <input id={"wd" + i} type="number" min={0} max={720} className="input" value={s.weekdayMinutes[i]} onChange={(e) => setS({ ...s, weekdayMinutes: s.weekdayMinutes.map((m, j) => (j === i ? Math.max(0, Number(e.target.value)) : m)) })} /></div>))}</div>
        <p className="text-xs text-muted">Minutes you can study each weekday. Use 0 for a rest day.</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <div><label className="label" htmlFor="mpt">Minutes per new topic</label><input id="mpt" type="number" min={10} className="input" value={s.minutesPerTopic} onChange={num("minutesPerTopic")} /></div>
          <div><label className="label" htmlFor="rm">Minutes per revision</label><input id="rm" type="number" min={5} className="input" value={s.revisionMinutes} onChange={num("revisionMinutes")} /></div>
          <div><label className="label" htmlFor="me">Mock test every N study days</label><input id="me" type="number" min={0} className="input" value={s.mockEvery} onChange={num("mockEvery")} /></div>
          <div><label className="label" htmlFor="mm">Mock test minutes</label><input id="mm" type="number" min={10} className="input" value={s.mockMinutes} onChange={num("mockMinutes")} /></div>
          <div><label className="label" htmlFor="bd">Final revision days</label><input id="bd" type="number" min={0} max={30} className="input" value={s.bufferDays} onChange={num("bufferDays")} /></div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary" disabled={busy} onClick={generate}><Wand2 size={16} /> {mine.length ? "Recalculate plan" : "Generate plan"}</button>
          <span className="text-xs text-muted">Highest-priority topics come first. Each topic is revised on day 4, 7, 14 and 30 after you finish learning it.</span>
        </div>
        {err && <p role="alert" className="text-sm text-bad">{err}{!exam.examDate && <> <Link className="underline" to={`/exams/${exam.id}`}>Set the date</Link></>}</p>}
        {res && (
          <div className="rounded-xl border border-line p-3 text-sm" role="status">
            <p>Plan created: <b>{res.stats.scheduled}</b> topics to learn, <b>{Math.round(res.stats.revisionMinutes / s.revisionMinutes)}</b> revisions and <b>{res.stats.mocks}</b> mock tests over {res.stats.days} days.</p>
            {res.unscheduled.length > 0 && <p className="mt-2 flex gap-2 text-warn"><AlertTriangle size={16} className="mt-0.5 shrink-0" /><span>{res.unscheduled.length} topic{res.unscheduled.length > 1 ? "s do" : " does"} not fit before the exam. You would need about {res.stats.extraHoursNeeded} more study hours, or fewer topics. Not scheduled: {res.unscheduled.slice(0, 8).join(", ")}{res.unscheduled.length > 8 ? "…" : ""}</span></p>}
          </div>)}
      </Card>

      {view.overdue.length > 0 && <Card><h2 className="mb-3 font-semibold text-bad">Overdue ({view.overdue.length})</h2><ul className="space-y-2">{view.overdue.map((t) => <TaskRow key={t.id} t={t} />)}</ul><p className="mt-2 text-xs text-muted">Mark them done, move them to another day, or press Recalculate to re-plan around them.</p></Card>}

      {mine.length === 0 ? <Empty title="No plan yet">Press “Generate plan”. Your syllabus needs topics and an exam date. <Link className="underline" to={`/exams/${exam.id}`}>Open syllabus</Link></Empty> :
        view.days.map(({ d, items }) => (
          <Card key={d}><h2 className="mb-3 font-semibold">{d === today ? "Today" : parseDay(d).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "short" })}{d === today && <span className="ml-2 text-xs font-normal text-muted">{d}</span>}</h2>
            {items.length ? <ul className="space-y-2">{items.map((t) => <TaskRow key={t.id} t={t} />)}</ul> : <p className="text-sm text-muted">Nothing planned.</p>}
            {d === today && <AddTask examId={exam.id} date={d} />}</Card>))}
      {view.later > 0 && <p className="text-xs text-muted">{view.later} more tasks are planned after the next 7 days. Open the <Link className="underline" to="/calendar">calendar</Link> to see them.</p>}
    </div>
  );
}
