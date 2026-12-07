import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Card, Empty, Ring } from "../components/ui.tsx";
import { ScoreLine } from "../components/Charts.tsx";
import { NoExam } from "../components/NoExam.tsx";
import { useApp } from "../store.tsx";
import { dayKey } from "../lib/model.ts";
import { groupAccuracy, habitStats, readiness, scoreSummary, weakAreas } from "../lib/stats.ts";

const Bar = ({ pct }: { pct: number }) => <div className="h-1.5 w-full rounded-full bg-line"><div className={`h-1.5 rounded-full ${pct < 50 ? "bg-bad" : pct < 75 ? "bg-warn" : "bg-good"}`} style={{ width: `${pct}%` }} /></div>;

export default function Analytics() {
  const { activeExam: exam, attempts, tasks, sessions } = useApp(); const today = dayKey(new Date());
  const a = useMemo(() => attempts.filter((x) => exam && x.examId === exam.id), [attempts, exam]);
  const t = useMemo(() => tasks.filter((x) => exam && x.examId === exam.id), [tasks, exam]);
  const d = useMemo(() => ({ rd: readiness(exam, a, t, today), sc: scoreSummary(a), subj: groupAccuracy(a, "subject"), chap: groupAccuracy(a, "chapter"), weak: weakAreas(a), hab: habitStats(sessions, t, a, today),
    topics: (exam?.subjects ?? []).flatMap((s) => s.chapters.flatMap((c) => c.topics.map((x) => ({ ...x, path: `${s.name} › ${c.name}` })))) }), [exam, a, t, sessions, today]);
  if (!exam) return <NoExam what="analytics" />;
  const tried = d.topics.filter((x) => (x.answered ?? 0) > 0).sort((p, q) => p.mastery - q.mastery);
  const recs: string[] = [];
  if (d.weak.length) recs.push(`Revise ${d.weak.slice(0, 3).map((w) => w.name.split(" › ").pop()).join(", ")}: accuracy is under 50% over at least 5 questions.`);
  if (d.hab.consistency30 < 50 && d.hab.totalHours > 0) recs.push(`You studied on ${d.hab.consistency30}% of the last 30 days. Short daily sessions help more than rare long ones.`);
  if (d.sc.mockChange !== null && d.sc.mockChange < 0) recs.push(`Your latest mock score is ${-d.sc.mockChange} points lower than your first. Review the wrong answers before the next mock.`);
  if (d.sc.secPerQuestion !== null && d.sc.secPerQuestion > 90) recs.push(`You average ${d.sc.secPerQuestion} s per question. Practise timed sets to improve speed.`);
  if (!a.length) recs.push("Take a practice or mock test. Accuracy, weak areas and readiness are calculated from your answers.");
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold">Performance Analytics</h1><p className="text-sm text-muted">{exam.name}. Every number comes from your own answers, tasks and study time. Nothing is estimated or invented.</p></div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="flex items-center gap-4"><Ring value={d.rd.pct ?? 0} size={96} label={d.rd.pct === null ? "—" : `${d.rd.pct}%`} />
          <div className="text-sm"><div className="font-semibold">Examination readiness</div>{d.rd.pct === null ? <p className="text-xs text-muted">Not enough data yet.</p> : <ul className="mt-1 space-y-0.5 text-xs text-muted">{d.rd.parts.map((p) => <li key={p.name}>{p.name}: {p.value}% (weight {p.weight})</li>)}</ul>}</div></Card>
        <Card><h2 className="mb-2 font-semibold">Tests</h2>{d.sc.count ? <div className="grid grid-cols-3 gap-2 text-center"><div><div className="text-2xl font-bold">{d.sc.avg}%</div><div className="text-xs text-muted">Average</div></div><div><div className="text-2xl font-bold">{d.sc.best}%</div><div className="text-xs text-muted">Highest</div></div><div><div className="text-2xl font-bold">{d.sc.count}</div><div className="text-xs text-muted">Taken</div></div></div> : <p className="text-sm text-muted">No tests taken yet.</p>}
          {d.sc.secPerQuestion !== null && <p className="mt-2 text-xs text-muted">Time management: {d.sc.secPerQuestion} s per question on average.</p>}</Card>
        <Card><h2 className="mb-2 font-semibold">Study</h2><div className="grid grid-cols-3 gap-2 text-center"><div><div className="text-2xl font-bold">{d.hab.totalHours.toFixed(1)}</div><div className="text-xs text-muted">Hours</div></div><div><div className="text-2xl font-bold">{d.hab.consistency30}%</div><div className="text-xs text-muted">Consistency 30d</div></div><div><div className="text-2xl font-bold">{d.hab.streak}</div><div className="text-xs text-muted">Day streak</div></div></div></Card>
      </div>
      <Card><h2 className="mb-2 font-semibold">Mock-test improvement</h2>{d.sc.mocks.length >= 2 ? <><ScoreLine data={d.sc.mocks.map((m, i) => ({ label: `#${i + 1}`, pct: m.pct }))} /><p className="text-xs text-muted">{d.sc.mockChange! >= 0 ? "+" : ""}{d.sc.mockChange} points from your first to your latest mock.</p></> : <Empty title="Needs two mock tests">Take at least two mock tests to see your trend. <Link className="underline" to="/mocks">Mock Examinations</Link></Empty>}</Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><h2 className="mb-3 font-semibold">Subject-wise accuracy</h2>{d.subj.length ? <ul className="space-y-2 text-sm">{d.subj.map((s) => <li key={s.name}><div className="mb-1 flex justify-between"><span>{s.name}</span><span>{s.pct}% <span className="text-xs text-muted">({s.correct}/{s.total})</span></span></div><Bar pct={s.pct} /></li>)}</ul> : <p className="text-sm text-muted">Appears after you answer questions that are linked to a subject.</p>}</Card>
        <Card><h2 className="mb-3 font-semibold">Chapter-wise accuracy</h2>{d.chap.length ? <ul className="max-h-72 space-y-2 overflow-auto pr-1 text-sm">{d.chap.map((s) => <li key={s.name}><div className="mb-1 flex justify-between"><span className="truncate">{s.name}</span><span>{s.pct}%</span></div><Bar pct={s.pct} /></li>)}</ul> : <p className="text-sm text-muted">Appears after you answer chapter-linked questions.</p>}</Card>
        <Card><h2 className="mb-3 font-semibold">Topic mastery</h2>{tried.length ? <ul className="max-h-72 space-y-2 overflow-auto pr-1 text-sm">{tried.map((x) => <li key={x.id}><div className="mb-1 flex justify-between"><span className="truncate">{x.name}</span><span>{x.mastery}% <span className="text-xs text-muted">({x.answered} q)</span></span></div><Bar pct={x.mastery} /></li>)}</ul> : <p className="text-sm text-muted">Practise a topic to see its mastery.</p>}</Card>
        <Card><h2 className="mb-3 font-semibold">Weak areas</h2>{d.weak.length ? <ul className="space-y-1 text-sm">{d.weak.map((w) => <li key={w.name} className="flex justify-between"><span>{w.name}</span><span className="text-bad">{w.pct}% ({w.total} q)</span></li>)}</ul> : <p className="text-sm text-muted">None detected. A weak area is a topic under 50% over at least 5 answered questions.</p>}</Card>
      </div>
      <Card><h2 className="mb-2 font-semibold">Recommendations</h2><ul className="list-disc space-y-1 pl-5 text-sm">{recs.map((r) => <li key={r}>{r}</li>)}</ul></Card>
    </div>
  );
}
