import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Flag } from "lucide-react";
import { Card } from "./ui.tsx";
import { useApp } from "../store.tsx";
import { saveAttempt } from "../lib/actions.ts";
import { scoreAttempt, type Attempt, type Question } from "../lib/quiz.ts";
import { groupAccuracy } from "../lib/stats.ts";

const L = "ABCDEF";
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export function QuizRunner({ questions, minutes, marksPerQ, negative, title, kind, onDone, onCancel }: {
  questions: Question[]; minutes: number | null; marksPerQ: number; negative: number; title: string; kind: "practice" | "mock"; onDone: (a: Attempt) => void; onCancel: () => void }) {
  const { activeExam: exam, profile } = useApp();
  const [i, setI] = useState(0); const [chosen, setChosen] = useState<(number | null)[]>(() => questions.map(() => null)); const [marked, setMarked] = useState<boolean[]>(() => questions.map(() => false));
  const started = useRef(Date.now()); const [left, setLeft] = useState(minutes ? minutes * 60 : 0); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const done = useRef(false);

  const submit = async (auto = false) => {
    if (done.current || !exam) return;
    const un = chosen.filter((c) => c === null).length;
    if (!auto && un > 0 && !confirm(`${un} question${un === 1 ? " is" : "s are"} unanswered. Submit anyway?`)) return;
    done.current = true; setBusy(true); setErr("");
    const sc = scoreAttempt(questions, chosen, marked, marksPerQ, negative);
    const a: Omit<Attempt, "id"> = { examId: exam.id, kind, title, startedAt: started.current, seconds: Math.round((Date.now() - started.current) / 1000), marksPerQ, negative, ...sc };
    try { const id = await saveAttempt(exam, a, profile?.masteryPct ?? 80); onDone({ ...a, id }); }
    catch (e) { done.current = false; setBusy(false); setErr(`Could not save your result: ${(e as Error).message}`); }
  };
  const submitRef = useRef(submit); submitRef.current = submit;
  useEffect(() => {
    if (!minutes) return;
    const t = setInterval(() => { const rem = Math.max(0, minutes * 60 - Math.floor((Date.now() - started.current) / 1000)); setLeft(rem); if (rem === 0) { clearInterval(t); submitRef.current(true); } }, 500);
    return () => clearInterval(t);
  }, [minutes]);
  useEffect(() => { const h = (e: BeforeUnloadEvent) => { if (!done.current) e.preventDefault(); }; window.addEventListener("beforeunload", h); return () => window.removeEventListener("beforeunload", h); }, []);

  const q = questions[i];
  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center gap-3 !p-3">
        <div className="min-w-0 flex-1"><div className="truncate font-semibold">{title}</div><div className="text-xs text-muted">Question {i + 1} of {questions.length} · {marksPerQ} mark{marksPerQ === 1 ? "" : "s"} each{negative > 0 ? ` · −${negative} for a wrong answer` : " · no negative marking"}</div></div>
        {minutes ? <div role="timer" aria-label="Time left" className={`rounded-xl border px-3 py-1.5 font-mono text-lg ${left < 60 ? "border-bad text-bad" : "border-line"}`}>{mmss(left)}</div> : <span className="chip">Untimed</span>}
        <button className="btn" onClick={() => { if (confirm("Leave this test? Your answers will not be saved.")) { done.current = true; onCancel(); } }}>Quit</button>
        <button className="btn btn-primary" disabled={busy} onClick={() => submit()}><Check size={15} /> Submit</button>
      </Card>
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
      <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
        <Card className="space-y-4">
          <div className="text-xs text-muted">{q.subjectName}{q.chapterName && ` › ${q.chapterName}`}{q.topicName && ` › ${q.topicName}`} · {q.difficulty}</div>
          <p className="whitespace-pre-wrap text-lg">{q.text}</p>
          <div className="space-y-2" role="radiogroup" aria-label="Options">
            {q.options.map((o, k) => (
              <button key={k} role="radio" aria-checked={chosen[i] === k} onClick={() => setChosen((c) => c.map((v, j) => (j === i ? (v === k ? null : k) : v)))}
                className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${chosen[i] === k ? "border-cyan bg-cyan/10" : "border-line hover:border-cyan/50"}`}>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line text-xs font-bold">{L[k]}</span><span>{o}</span></button>))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
            <button className="btn" disabled={i === questions.length - 1} onClick={() => setI(i + 1)}>Next</button>
            <button className={`btn ${marked[i] ? "!border-warn text-warn" : ""}`} onClick={() => setMarked((m) => m.map((v, j) => (j === i ? !v : v)))}><Flag size={14} /> {marked[i] ? "Marked for review" : "Mark for review"}</button>
            <button className="btn" onClick={() => setChosen((c) => c.map((v, j) => (j === i ? null : v)))}>Clear answer</button>
          </div>
        </Card>
        <Card><h2 className="mb-2 text-sm font-semibold">Question palette</h2>
          <div className="grid grid-cols-5 gap-1.5">{questions.map((_, k) => (
            <button key={k} aria-label={`Question ${k + 1}${chosen[k] !== null ? ", answered" : ""}${marked[k] ? ", marked" : ""}`} onClick={() => setI(k)}
              className={`h-9 rounded-lg border text-sm ${k === i ? "border-cyan" : "border-line"} ${marked[k] ? "bg-warn/25" : chosen[k] !== null ? "bg-good/25" : ""}`}>{k + 1}</button>))}</div>
          <p className="mt-3 text-xs text-muted">Green answered · orange marked · plain not answered.</p></Card>
      </div>
    </div>
  );
}

export function QuizResult({ a, questions, onClose }: { a: Attempt; questions: Question[]; onClose: () => void }) {
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const subj = groupAccuracy([a], "subject"); const pct = a.maxScore ? Math.round(Math.max(0, a.score / a.maxScore) * 100) : 0;
  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">Result: {a.title}</h2><button className="btn" onClick={onClose}>Close</button></div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {[["Score", `${a.score} / ${a.maxScore}`], ["Percentage", `${pct}%`], ["Correct", a.correct], ["Wrong", a.wrong], ["Skipped", a.skipped]].map(([k, v]) => <div key={String(k)} className="rounded-xl border border-line p-3"><div className="text-xs text-muted">{k}</div><div className="text-xl font-bold">{v}</div></div>)}
        </div>
        <p className="text-sm text-muted">Time taken {mmss(a.seconds)} · {a.total ? Math.round(a.seconds / a.total) : 0} s per question · saved to your analytics, habit tracker and topic mastery.</p>
        {subj.length > 1 && <ul className="text-sm">{subj.map((s) => <li key={s.name} className="flex justify-between border-b border-line py-1"><span>{s.name}</span><span>{s.correct}/{s.total} ({s.pct}%)</span></li>)}</ul>}
      </Card>
      <Card><h3 className="mb-3 font-semibold">Review your answers</h3>
        <ol className="space-y-3">{a.answers.map((x, k) => { const q = byId.get(x.qid); if (!q) return null; return (
          <li key={k} className="rounded-xl border border-line p-3 text-sm">
            <div className="mb-1 flex items-start gap-2"><span className={`chip ${x.correct ? "!text-good" : x.chosen === null ? "" : "!text-bad"}`}>{x.correct ? "Correct" : x.chosen === null ? "Skipped" : "Wrong"}</span><span className="font-medium">{k + 1}. {q.text}</span></div>
            <div className="text-muted">Your answer: {x.chosen === null ? "none" : `${L[x.chosen]}) ${q.options[x.chosen]}`}{!x.correct && <> · Correct: <span className="text-good">{L[q.answer]}) {q.options[q.answer]}</span></>}</div>
            {q.explanation && <div className="mt-1 text-xs">Explanation: {q.explanation}</div>}
            <div className="mt-1 text-[11px] text-muted">{q.source === "previous-year" ? `Marked by you as a previous-year question${q.sourceNote ? ` (${q.sourceNote})` : ""}` : q.source === "ai" ? "AI-generated practice question. Not an official question; check the answer if unsure." : "Added by you"}</div></li>); })}</ol></Card>
    </div>
  );
}
