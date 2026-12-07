import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card, Empty } from "../components/ui.tsx";
import { NoExam } from "../components/NoExam.tsx";
import { TaskRow } from "../components/TaskRow.tsx";
import { QuizResult, QuizRunner } from "../components/Quiz.tsx";
import { useApp } from "../store.tsx";
import { addRevisionTask } from "../lib/actions.ts";
import { dayKey } from "../lib/model.ts";
import { addDays } from "../lib/planner.ts";
import { pickQuestions, type Attempt, type Question } from "../lib/quiz.ts";

export default function Revision() {
  const { activeExam: exam, tasks, questions } = useApp(); const today = dayKey(new Date());
  const [run, setRun] = useState<Question[] | null>(null); const [res, setRes] = useState<{ a: Attempt; qs: Question[] } | null>(null); const [msg, setMsg] = useState("");
  const d = useMemo(() => {
    const rev = tasks.filter((t) => exam && t.examId === exam.id && t.kind === "revision"), open = rev.filter((t) => t.status !== "done");
    const topics = (exam?.subjects ?? []).flatMap((s) => s.chapters.flatMap((c) => c.topics.map((t) => ({ ...t, path: `${s.name} › ${c.name}` }))));
    return { due: open.filter((t) => t.date <= today).sort((a, b) => a.date.localeCompare(b.date)), upcoming: open.filter((t) => t.date > today && t.date <= addDays(today, 7)).sort((a, b) => a.date.localeCompare(b.date)),
      forgotten: open.filter((t) => t.date <= addDays(today, -3)), doneCount: rev.length - open.length,
      weak: topics.filter((t) => (t.answered ?? 0) >= 5 && t.mastery < 50), topics };
  }, [tasks, exam, today]);
  if (!exam) return <NoExam what="revision" />;
  if (run) return <QuizRunner questions={run} minutes={null} marksPerQ={1} negative={0} title="Mixed revision test" kind="practice" onCancel={() => setRun(null)} onDone={(a) => { setRes({ a, qs: run }); setRun(null); }} />;
  if (res) return <QuizResult a={res.a} questions={res.qs} onClose={() => setRes(null)} />;
  const pool = (ids: Set<string>) => questions.filter((q) => q.examId === exam.id && q.topicId && ids.has(q.topicId));
  const startMixed = (ids: Set<string>, label: string) => { const p = pool(ids); if (!p.length) return setMsg(`No questions found for ${label}. Add questions for those topics in the Practice Zone.`); setRun(pickQuestions(p, 10)); };
  const learned = new Set(tasks.filter((t) => t.examId === exam.id && t.kind === "learn" && t.status === "done" && t.topicId).map((t) => t.topicId!));
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold">Revision Centre</h1><p className="text-sm text-muted">{exam.name}. Each topic you finish learning is scheduled for revision on day 4, 7, 14 and 30 (the learning day is day 1). Revisions you finish are never repeated when you recalculate.</p></div>
      <div className="grid gap-3 sm:grid-cols-4">{[["Due now", d.due.length], ["Next 7 days", d.upcoming.length], ["Forgotten (3+ days late)", d.forgotten.length], ["Revisions completed", d.doneCount]].map(([k, v]) => <Card key={String(k)} className="!p-4"><div className="text-xs text-muted">{k}</div><div className="text-2xl font-bold">{v}</div></Card>)}</div>
      <Card><h2 className="mb-3 font-semibold">Due now</h2>{d.due.length ? <ul className="space-y-2">{d.due.map((t) => <TaskRow key={t.id} t={t} />)}</ul> : <Empty title="Nothing due">{tasks.some((t) => t.examId === exam.id) ? "You are up to date." : "Generate a plan in the Study Planner to schedule revisions."} <Link className="underline" to="/planner">Open planner</Link></Empty>}</Card>
      {d.upcoming.length > 0 && <Card><h2 className="mb-3 font-semibold">Coming up (7 days)</h2><ul className="space-y-2">{d.upcoming.map((t) => <TaskRow key={t.id} t={t} />)}</ul></Card>}
      <Card className="space-y-3"><h2 className="font-semibold">Weak topics</h2>
        <p className="text-xs text-muted">Topics where you answered at least 5 questions and your mastery is below 50%.</p>
        {d.weak.length ? <ul className="space-y-2">{d.weak.map((t) => <li key={t.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-2.5 text-sm"><div className="min-w-0 flex-1"><div className="font-medium">{t.name}</div><div className="text-xs text-muted">{t.path} · mastery {t.mastery}% over {t.answered} questions</div></div>
          <button className="btn !px-2.5 !py-1.5 text-xs" onClick={() => addRevisionTask(exam.id, addDays(today, 1), t.id, `Extra revision: ${t.name}`).then(() => setMsg(`Added an extra revision for ${t.name} tomorrow.`))}>Add revision tomorrow</button>
          <button className="btn !px-2.5 !py-1.5 text-xs" onClick={() => startMixed(new Set([t.id]), t.name)}>Practise</button></li>)}</ul> : <p className="text-sm text-muted">No weak topics detected yet. They appear after you practise.</p>}
      </Card>
      <Card className="space-y-2"><h2 className="font-semibold">Mixed revision test</h2><p className="text-sm text-muted">Ten random questions from your question bank.</p>
        <div className="flex flex-wrap gap-2"><button className="btn btn-primary" onClick={() => startMixed(learned, "topics you have learned")}>Topics I have learned ({learned.size})</button>
          <button className="btn" onClick={() => startMixed(new Set(d.weak.map((t) => t.id)), "weak topics")} disabled={!d.weak.length}>Weak topics only</button>
          <button className="btn" onClick={() => startMixed(new Set(d.topics.map((t) => t.id)), "your syllabus")}>Whole syllabus</button></div></Card>
      {msg && <p role="status" className="text-sm text-cyan">{msg}</p>}
    </div>
  );
}
