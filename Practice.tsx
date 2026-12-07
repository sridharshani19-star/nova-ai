import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { Card, Empty } from "../components/ui.tsx";
import { NoExam } from "../components/NoExam.tsx";
import { ScopePicker, scopeNames } from "../components/ScopePicker.tsx";
import { QuizResult, QuizRunner } from "../components/Quiz.tsx";
import { useApp } from "../store.tsx";
import { addQuestions, deleteQuestion, loadDocumentPages } from "../lib/actions.ts";
import { askGemini, getAiKey, topPassages } from "../lib/ai.ts";
import { DIFFICULTIES, filterBank, parseQuestions, pickQuestions, type Attempt, type Difficulty, type QSource, type Question, type Scope } from "../lib/quiz.ts";

export default function Practice() {
  const { activeExam: exam, questions } = useApp(); const [sp] = useSearchParams();
  const [tab, setTab] = useState<"practise" | "bank">("practise");
  const [run, setRun] = useState<{ qs: Question[]; minutes: number | null; title: string } | null>(null); const [res, setRes] = useState<{ a: Attempt; qs: Question[] } | null>(null);
  if (!exam) return <NoExam what="practice" />;
  if (run) return <QuizRunner questions={run.qs} minutes={run.minutes} marksPerQ={1} negative={0} title={run.title} kind="practice" onCancel={() => setRun(null)} onDone={(a) => { setRes({ a, qs: run.qs }); setRun(null); }} />;
  if (res) return <QuizResult a={res.a} questions={res.qs} onClose={() => setRes(null)} />;
  const bank = questions.filter((q) => q.examId === exam.id);
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold">Practice Zone</h1><p className="text-sm text-muted">{exam.name}. Practise with your own question bank. Results update your topic mastery, analytics and habit tracker. {bank.length} question{bank.length === 1 ? "" : "s"} in your bank.</p></div>
      <div className="flex gap-2"><button className={`btn ${tab === "practise" ? "btn-primary" : ""}`} onClick={() => setTab("practise")}>Practise</button><button className={`btn ${tab === "bank" ? "btn-primary" : ""}`} onClick={() => setTab("bank")}>Question bank</button></div>
      {tab === "practise" ? <Setup exam={exam} bank={bank} initTopic={sp.get("topic")} onStart={setRun} /> : <Bank exam={exam} bank={bank} />}
    </div>
  );
}

function findTopic(exam: NonNullable<ReturnType<typeof useApp>["activeExam"]>, id: string | null): Scope {
  if (id) for (const s of exam.subjects) for (const c of s.chapters) if (c.topics.some((t) => t.id === id)) return { subjectId: s.id, chapterId: c.id, topicId: id };
  return {};
}

function Setup({ exam, bank, initTopic, onStart }: { exam: NonNullable<ReturnType<typeof useApp>["activeExam"]>; bank: Question[]; initTopic: string | null; onStart: (r: { qs: Question[]; minutes: number | null; title: string }) => void }) {
  const [sc, setSc] = useState<Scope>(() => findTopic(exam, initTopic)); const [diff, setDiff] = useState<Difficulty | "all">("all"); const [count, setCount] = useState(5);
  const [timed, setTimed] = useState(false); const [mins, setMins] = useState(5); const [msg, setMsg] = useState("");
  const avail = useMemo(() => filterBank(bank, exam.id, sc, diff), [bank, exam.id, sc, diff]);
  return (
    <Card className="space-y-4">
      <ScopePicker exam={exam} value={sc} onChange={setSc} idp="pz" />
      <div className="grid gap-3 sm:grid-cols-4">
        <div><label className="label" htmlFor="pd">Difficulty</label><select id="pd" className="input" value={diff} onChange={(e) => setDiff(e.target.value as Difficulty | "all")}><option value="all">All levels</option>{DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}</select></div>
        <div><label className="label" htmlFor="pc">Number of questions</label><input id="pc" type="number" min={1} max={100} className="input" value={count} onChange={(e) => setCount(Math.max(1, Number(e.target.value)))} /></div>
        <div className="flex items-end gap-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={timed} onChange={(e) => setTimed(e.target.checked)} /> Timed test</label></div>
        {timed && <div><label className="label" htmlFor="pm">Minutes</label><input id="pm" type="number" min={1} className="input" value={mins} onChange={(e) => setMins(Math.max(1, Number(e.target.value)))} /></div>}
      </div>
      <p className="text-sm text-muted">{avail.length} matching question{avail.length === 1 ? "" : "s"}.</p>
      <button className="btn btn-primary" onClick={() => { if (!avail.length) return setMsg("No questions match. Add some in the Question bank tab."); const names = scopeNames(exam, sc);
        onStart({ qs: pickQuestions(avail, count), minutes: timed ? mins : null, title: `Practice: ${names.topicName || names.chapterName || names.subjectName || "all topics"}` }); }}>Start practice</button>
      {msg && <p role="alert" className="text-sm text-warn">{msg}</p>}
      <p className="text-xs text-muted">Add questions in the Question bank tab: type or paste your own, or generate 5 at a time with the AI (needs your Gemini key; AI questions are labelled and are not official).</p>
    </Card>
  );
}

function Bank({ exam, bank }: { exam: NonNullable<ReturnType<typeof useApp>["activeExam"]>; bank: Question[] }) {
  const [sc, setSc] = useState<Scope>({}); const [diff, setDiff] = useState<Difficulty>("beginner"); const [src, setSrc] = useState<QSource>("own"); const [note, setNote] = useState("");
  const [f, setF] = useState({ text: "", o: ["", "", "", ""], ans: 0, exp: "" }); const [paste, setPaste] = useState(""); const [msg, setMsg] = useState(""); const [errs, setErrs] = useState<string[]>([]);
  const meta = () => ({ ...sc, ...scopeNames(exam, sc), difficulty: diff, source: src, ...(src === "previous-year" && note.trim() ? { sourceNote: note.trim().slice(0, 120) } : {}) });
  const list = useMemo(() => filterBank(bank, exam.id, sc), [bank, exam.id, sc]);
  const { docs } = useApp(); const [genBusy, setGenBusy] = useState(false);
  const generate = async () => {
    setMsg(""); setErrs([]); const n = scopeNames(exam, sc); const label = n.topicName || n.chapterName || n.subjectName;
    if (!label) return setMsg("Pick a subject, chapter or topic first so the AI knows what to write about.");
    setGenBusy(true);
    try {
      const pages = []; for (const d of docs.filter((x) => x.examId === exam.id).slice(0, 5)) { try { pages.push({ doc: d.name, texts: await loadDocumentPages(d.id) }); } catch { /* skip */ } }
      const ps = topPassages(pages, label, 4);
      const reply = await askGemini([], `Write 5 multiple-choice practice questions on "${label}" for a competitive exam, ${diff} level. Use EXACTLY this format for each question, with a blank line between questions and no other text:\nQ: question\nA) option\nB) option\nC) option\nD) option\nAnswer: B\nExplanation: one short line\nDouble-check that each marked answer is correct.`, ps);
      const r = parseQuestions(reply); setErrs(r.errors);
      if (!r.items.length) return setMsg("The AI answer could not be read as questions. Try again.");
      await addQuestions(exam.id, r.items, { ...sc, ...n, difficulty: diff, source: "ai" });
      setMsg(`Added ${r.items.length} AI-generated questions (labelled AI, not official). Please check them before relying on them.`);
    } catch (x) { setMsg((x as Error).message); }
    setGenBusy(false);
  };
  const addOne = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(""); const opts = f.o.map((x) => x.trim()).filter(Boolean);
    if (!f.text.trim() || opts.length < 2 || !f.o[f.ans]?.trim()) return setMsg("Enter the question, at least two options, and choose a correct option that is filled in.");
    try { const ans = f.o.slice(0, f.ans).filter((x) => x.trim()).length; await addQuestions(exam.id, [{ text: f.text.trim(), options: opts, answer: ans, explanation: f.exp.trim() }], meta()); setF({ text: "", o: ["", "", "", ""], ans: 0, exp: "" }); setMsg("Question added."); } catch (x) { setMsg((x as Error).message); }
  };
  const importPaste = async () => {
    setMsg(""); const r = parseQuestions(paste); setErrs(r.errors); if (!r.items.length) return setMsg("No valid questions found.");
    try { await addQuestions(exam.id, r.items, meta()); setMsg(`Added ${r.items.length} question${r.items.length === 1 ? "" : "s"}${r.errors.length ? `; ${r.errors.length} skipped` : ""}.`); if (!r.errors.length) setPaste(""); } catch (x) { setMsg((x as Error).message); }
  };
  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <h2 className="font-semibold">Add questions</h2>
        <ScopePicker exam={exam} value={sc} onChange={setSc} idp="qb" />
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="label" htmlFor="qd">Difficulty</label><select id="qd" className="input" value={diff} onChange={(e) => setDiff(e.target.value as Difficulty)}>{DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}</select></div>
          <div><label className="label" htmlFor="qs">Source</label><select id="qs" className="input" value={src} onChange={(e) => setSrc(e.target.value as QSource)}><option value="own">Written or collected by me</option><option value="previous-year">Previous-year paper (I confirm it is real)</option></select></div>
          {src === "previous-year" && <div><label className="label" htmlFor="qn">Paper details</label><input id="qn" className="input" placeholder="e.g. RRB NTPC 2021, shift 1" value={note} onChange={(e) => setNote(e.target.value)} /></div>}
        </div>
        <p className="text-xs text-muted">Pick a topic so practice results update that topic’s mastery. NOVA cannot verify that a question is from an official paper; the label is what you tell it.</p>
        <form onSubmit={addOne} className="space-y-2 rounded-xl border border-line p-3">
          <label className="label" htmlFor="qt">Question</label><textarea id="qt" className="input" rows={2} maxLength={1000} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} />
          <div className="grid gap-2 sm:grid-cols-2">{f.o.map((o, k) => (
            <div key={k} className="flex items-center gap-2"><input type="radio" name="ans" aria-label={`Option ${"ABCD"[k]} is correct`} checked={f.ans === k} onChange={() => setF({ ...f, ans: k })} />
              <input aria-label={`Option ${"ABCD"[k]}`} className="input" placeholder={`Option ${"ABCD"[k]}`} maxLength={300} value={o} onChange={(e) => setF({ ...f, o: f.o.map((x, j) => (j === k ? e.target.value : x)) })} /></div>))}</div>
          <label className="label" htmlFor="qe">Explanation (optional)</label><input id="qe" className="input" maxLength={1500} value={f.exp} onChange={(e) => setF({ ...f, exp: e.target.value })} />
          <button className="btn btn-primary">Add question</button>
        </form>
        <div className="flex flex-wrap items-center gap-2"><button className="btn" disabled={genBusy || !getAiKey()} onClick={generate}>{genBusy ? "Writing questions…" : "Generate 5 questions with AI"}</button>{!getAiKey() && <span className="text-xs text-muted">Add your Gemini key in Settings to use this.</span>}</div>
        <details className="rounded-xl border border-line p-3"><summary className="cursor-pointer text-sm font-medium">Paste many questions at once</summary>
          <pre className="my-2 overflow-auto rounded-lg bg-black/20 p-2 text-xs">{`Q: What is 20% of 50?\nA) 5\nB) 10\nC) 15\nD) 20\nAnswer: B\nExplanation: 20/100 x 50 = 10\n\nQ: Next question...`}</pre>
          <textarea aria-label="Paste questions" className="input" rows={8} value={paste} onChange={(e) => setPaste(e.target.value)} />
          <button className="btn mt-2" onClick={importPaste}>Import pasted questions</button>
          {errs.length > 0 && <ul className="mt-2 text-xs text-warn">{errs.map((x) => <li key={x}>{x}</li>)}</ul>}
        </details>
        {msg && <p role="status" className="text-sm text-cyan">{msg}</p>}
      </Card>
      <Card><h2 className="mb-3 font-semibold">Your questions ({list.length})</h2>
        {list.length === 0 ? <Empty title="No questions yet">Add questions above.</Empty> : <ul className="max-h-[28rem] space-y-2 overflow-auto pr-1">{list.map((q) => (
          <li key={q.id} className="flex items-start gap-2 rounded-xl border border-line p-2.5 text-sm"><div className="min-w-0 flex-1"><div>{q.text}</div>
            <div className="mt-1 flex flex-wrap gap-1 text-xs text-muted"><span className="chip">{q.difficulty}</span>{q.topicName && <span className="chip">{q.topicName}</span>}<span className="chip">{q.source === "previous-year" ? `previous year${q.sourceNote ? `: ${q.sourceNote}` : ""}` : q.source === "ai" ? "AI-generated" : "own"}</span></div></div>
            <button className="btn btn-danger !p-1.5" aria-label="Delete question" onClick={() => confirm("Delete this question?") && deleteQuestion(q.id)}><Trash2 size={13} /></button></li>))}</ul>}
      </Card>
    </div>
  );
}
