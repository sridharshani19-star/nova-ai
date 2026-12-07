import { useMemo, useState } from "react";
import { Play, Trash2 } from "lucide-react";
import { Card, Empty } from "../components/ui.tsx";
import { NoExam } from "../components/NoExam.tsx";
import { ScopePicker, scopeLevel, scopeNames } from "../components/ScopePicker.tsx";
import { QuizResult, QuizRunner } from "../components/Quiz.tsx";
import { useApp } from "../store.tsx";
import { deleteMockSet, saveMockSet } from "../lib/actions.ts";
import { filterBank, pickQuestions, type Attempt, type MockSet, type Question, type Scope } from "../lib/quiz.ts";

export default function Mocks() {
  const { activeExam: exam, questions, mocks, attempts } = useApp();
  const [run, setRun] = useState<{ set: MockSet; qs: Question[] } | null>(null); const [res, setRes] = useState<{ a: Attempt; qs: Question[] } | null>(null);
  const [name, setName] = useState(""); const [sc, setSc] = useState<Scope>({}); const [count, setCount] = useState(20); const [mins, setMins] = useState(30); const [marks, setMarks] = useState(1); const [neg, setNeg] = useState(0.25);
  const [src, setSrc] = useState<"all" | "previous-year">("all"); const [msg, setMsg] = useState("");
  const mine = useMemo(() => mocks.filter((m) => exam && m.examId === exam.id), [mocks, exam]);
  const history = useMemo(() => attempts.filter((a) => exam && a.examId === exam.id && a.kind === "mock"), [attempts, exam]);
  if (!exam) return <NoExam what="mock examinations" />;
  if (run) return <QuizRunner questions={run.qs} minutes={run.set.minutes} marksPerQ={run.set.marksPerQ} negative={run.set.negative} title={run.set.name} kind="mock" onCancel={() => setRun(null)} onDone={(a) => { setRes({ a, qs: run.qs }); setRun(null); }} />;
  if (res) return <QuizResult a={res.a} questions={res.qs} onClose={() => setRes(null)} />;
  const avail = filterBank(questions, exam.id, sc, "all", src);
  const create = async () => {
    setMsg(""); if (!name.trim()) return setMsg("Give the mock test a name.");
    const qs = pickQuestions(avail, count); if (qs.length < 1) return setMsg("No questions match this selection. Add questions in the Practice Zone first.");
    const n = scopeNames(exam, sc); const lvl = scopeLevel(sc);
    try { await saveMockSet({ examId: exam.id, name: name.trim().slice(0, 100), scope: lvl, scopeName: n.topicName || n.chapterName || n.subjectName || "Full syllabus", questionIds: qs.map((q) => q.id), minutes: mins, marksPerQ: marks, negative: neg, source: src }); setName(""); setMsg(`Created with ${qs.length} questions${qs.length < count ? ` (only ${qs.length} available)` : ""}.`); } catch (e) { setMsg((e as Error).message); }
  };
  const start = (m: MockSet) => { const byId = new Map(questions.map((q) => [q.id, q])); const qs = m.questionIds.map((id) => byId.get(id)).filter((q): q is Question => !!q); if (!qs.length) return setMsg("The questions of this set were deleted."); setRun({ set: m, qs }); };
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold">Mock Examinations</h1><p className="text-sm text-muted">{exam.name}. Build mock tests from your question bank, then take them with a timer, question palette, mark-for-review and negative marking.</p></div>
      <Card className="space-y-3">
        <h2 className="font-semibold">Create a mock test</h2>
        <div><label className="label" htmlFor="mn">Name</label><input id="mn" className="input" value={name} maxLength={100} placeholder="e.g. Full-length mock 1" onChange={(e) => setName(e.target.value)} /></div>
        <ScopePicker exam={exam} value={sc} onChange={setSc} idp="mk" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <div><label className="label" htmlFor="mc">Questions</label><input id="mc" type="number" min={1} max={200} className="input" value={count} onChange={(e) => setCount(Math.max(1, Number(e.target.value)))} /></div>
          <div><label className="label" htmlFor="mm">Minutes</label><input id="mm" type="number" min={1} className="input" value={mins} onChange={(e) => setMins(Math.max(1, Number(e.target.value)))} /></div>
          <div><label className="label" htmlFor="mk">Marks per question</label><input id="mk" type="number" min={0.25} step={0.25} className="input" value={marks} onChange={(e) => setMarks(Math.max(0.25, Number(e.target.value)))} /></div>
          <div><label className="label" htmlFor="ng">Negative marks per wrong</label><input id="ng" type="number" min={0} step={0.05} className="input" value={neg} onChange={(e) => setNeg(Math.max(0, Number(e.target.value)))} /></div>
          <div><label className="label" htmlFor="ms">Questions from</label><select id="ms" className="input" value={src} onChange={(e) => setSrc(e.target.value as "all" | "previous-year")}><option value="all">Whole bank</option><option value="previous-year">Previous-year only</option></select></div>
        </div>
        <p className="text-sm text-muted">{avail.length} question{avail.length === 1 ? "" : "s"} available for this selection. Leave subject empty for a full-length mock.</p>
        <button className="btn btn-primary" onClick={create}>Create mock test</button>{msg && <p role="status" className="text-sm text-cyan">{msg}</p>}
      </Card>
      <Card><h2 className="mb-3 font-semibold">Your mock tests</h2>
        {mine.length === 0 ? <Empty title="No mock tests yet">Create one above.</Empty> : <ul className="space-y-2">{mine.map((m) => { const last = history.find((a) => a.title === m.name); return (
          <li key={m.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-2.5"><div className="min-w-0 flex-1"><div className="font-medium">{m.name}</div>
            <div className="text-xs text-muted">{m.scopeName} · {m.questionIds.length} questions · {m.minutes} min · +{m.marksPerQ}/−{m.negative}{m.source === "previous-year" ? " · previous-year only" : ""}{last && ` · last score ${last.score}/${last.maxScore}`}</div></div>
            <button className="btn btn-primary" onClick={() => start(m)}><Play size={14} /> Start</button>
            <button className="btn btn-danger !p-1.5" aria-label={`Delete ${m.name}`} onClick={() => confirm(`Delete "${m.name}"? Past results stay.`) && deleteMockSet(m.id)}><Trash2 size={13} /></button></li>); })}</ul>}
      </Card>
      <Card><h2 className="mb-3 font-semibold">Results history</h2>
        {history.length === 0 ? <p className="text-sm text-muted">No mock tests taken yet.</p> : <table className="w-full text-sm"><thead className="text-left text-xs text-muted"><tr><th className="py-1">Test</th><th>Date</th><th>Score</th><th>Correct</th><th>Time</th></tr></thead>
          <tbody>{history.map((a) => <tr key={a.id} className="border-t border-line"><td className="py-1.5">{a.title}</td><td>{new Date(a.startedAt).toLocaleDateString()}</td><td>{a.score}/{a.maxScore}</td><td>{a.correct}/{a.total}</td><td>{Math.round(a.seconds / 60)} min</td></tr>)}</tbody></table>}
      </Card>
    </div>
  );
}
