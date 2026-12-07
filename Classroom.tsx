import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card, Empty } from "../components/ui.tsx";
import Markdown from "../components/MarkdownLazy.tsx";
import { NoExam } from "../components/NoExam.tsx";
import { useApp } from "../store.tsx";
import { addQuestions, deleteLesson, loadDocumentPages, saveLesson, setTopicStatus } from "../lib/actions.ts";
import { askGemini, getAiKey, lessonPrompt, levelFor, practicePrompt, topPassages } from "../lib/ai.ts";
import { parseQuestions } from "../lib/quiz.ts";
import { snippets } from "../lib/pdfText.ts";
import type { TopicStatus } from "../lib/model.ts";

const PR = { highest: 0, high: 1, medium: 2, low: 3 } as const;
export default function Classroom() {
  const { activeExam: exam, docs, lessons } = useApp();
  const topics = useMemo(() => (exam?.subjects ?? []).flatMap((s) => s.chapters.flatMap((c) => c.topics.map((t) => ({ ...t, path: `${s.name} › ${c.name}`, sId: s.id, sName: s.name, cId: c.id, cName: c.name })))), [exam]);
  const weak = topics.filter((t) => (t.answered ?? 0) >= 5 && t.mastery < 50);
  const next = [...topics].filter((t) => t.status !== "mastered").sort((a, b) => PR[a.priority] - PR[b.priority])[0];
  const [sel, setSel] = useState<string>(""); const topic = topics.find((t) => t.id === sel) ?? weak[0] ?? next;
  const [hits, setHits] = useState<{ doc: string; page: number; text: string; kind: string }[]>([]); const [busy, setBusy] = useState(false);
  const examDocs = docs.filter((d) => exam && d.examId === exam.id);
  useEffect(() => {
    let off = false; setHits([]); if (!topic || !examDocs.length) return; setBusy(true);
    (async () => { const out: typeof hits = []; for (const d of examDocs) { try { const pages = await loadDocumentPages(d.id); for (const h of snippets(pages, topic.name, 4)) out.push({ doc: d.name, page: h.page, text: h.text, kind: d.kind }); } catch { /* skip unreadable doc */ } }
      if (!off) { setHits(out.slice(0, 8)); setBusy(false); } })();
    return () => { off = true; };
  }, [topic?.id, examDocs.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const lesson = lessons.find((l) => topic && l.topicId === topic.id);
  const [lBusy, setLBusy] = useState(false); const [pBusy, setPBusy] = useState(false); const [lMsg, setLMsg] = useState(""); const [lErr, setLErr] = useState("");
  const level = topic ? levelFor(topic.mastery, topic.answered ?? 0) : "beginner";
  const gather = async () => { const pages = []; for (const d of examDocs.slice(0, 5)) { try { pages.push({ doc: d.name, texts: await loadDocumentPages(d.id) }); } catch { /* skip */ } } return topPassages(pages, topic!.name, 5); };
  const teach = async () => {
    if (!exam || !topic) return; setLErr(""); setLMsg(""); setLBusy(true);
    try {
      const ps = await gather(); const md = await askGemini([], lessonPrompt(topic.name, topic.path, level, ps.length > 0), ps);
      await saveLesson({ examId: exam.id, topicId: topic.id, topicName: topic.name, level, markdown: md, sources: [...new Set(ps.map((p) => `${p.doc}, page ${p.page}`))] });
    } catch (e) { setLErr((e as Error).message); }
    setLBusy(false);
  };
  const practise = async () => {
    if (!exam || !topic) return; setLErr(""); setLMsg(""); setPBusy(true);
    try {
      const ps = await gather(); const r = parseQuestions(await askGemini([], practicePrompt(topic.name, level, 5), ps));
      if (!r.items.length) throw new Error("The AI answer could not be read as questions. Try again.");
      await addQuestions(exam.id, r.items, { subjectId: topic.sId, chapterId: topic.cId, topicId: topic.id, subjectName: topic.sName, chapterName: topic.cName, topicName: topic.name, difficulty: level, source: "ai" });
      setLMsg(`Added ${r.items.length} ${level}-level AI questions for this topic (labelled AI, not official).`);
    } catch (e) { setLErr((e as Error).message); }
    setPBusy(false);
  };
  if (!exam) return <NoExam what="the classroom" />;
  if (!topics.length) return <Card className="mx-auto mt-10 max-w-md text-center"><h1 className="text-xl font-bold">No topics yet</h1><p className="mt-2 text-sm text-muted">Add topics to your syllabus, or add headings from an uploaded document.</p><Link className="btn btn-primary mt-4 inline-flex" to="/materials">Study Materials</Link></Card>;
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold">Learning Classroom</h1><p className="text-sm text-muted">{exam.name}. Pick a topic, read the matching passages from your own uploaded material, then practise it. NOVA recommends what to study next from your priorities and test results.</p></div>
      <Card className="space-y-2"><h2 className="font-semibold">Recommended next</h2>
        {weak.length > 0 && <p className="text-sm">Weak area: <button className="underline" onClick={() => setSel(weak[0].id)}>{weak[0].name}</button> (mastery {weak[0].mastery}% over {weak[0].answered} questions). Revise it before moving on.</p>}
        {next && <p className="text-sm">By priority: <button className="underline" onClick={() => setSel(next.id)}>{next.name}</button> <span className="text-muted">({next.priority} priority · {next.path})</span></p>}
      </Card>
      {topic && <Card className="space-y-3">
        <div className="flex flex-wrap items-center gap-2"><div className="min-w-0 flex-1"><label className="label" htmlFor="ct">Topic</label>
          <select id="ct" className="input" value={topic.id} onChange={(e) => setSel(e.target.value)}>{topics.map((t) => <option key={t.id} value={t.id}>{t.path} › {t.name}</option>)}</select></div>
          <div><label className="label" htmlFor="cs">Status</label><select id="cs" className="input" value={topic.status} onChange={(e) => setTopicStatus(exam, topic.id, e.target.value as TopicStatus)}>{["not_started", "learning", "practising", "mastered"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select></div></div>
        <div className="flex flex-wrap gap-2 text-xs"><span className="chip">{topic.priority} priority</span><span className="chip">mastery {topic.mastery}%</span><span className="chip">{topic.answered ?? 0} questions answered</span></div>
        <div className="flex flex-wrap gap-2"><Link className="btn btn-primary inline-flex" to={`/practice?topic=${topic.id}`}>Practise this topic</Link><Link className="btn inline-flex" to={`/assistant?ask=${encodeURIComponent(`Explain ${topic.name} step by step with one worked example`)}`}>Explain with AI</Link></div>
      </Card>}
      {topic && <Card className="space-y-3"><div className="flex flex-wrap items-center gap-2"><h2 className="flex-1 font-semibold">AI lesson for this topic</h2><span className="chip">level: {level}</span></div>
        <p className="text-xs text-muted">NOVA writes a lesson (concept, formulas, 4 worked examples, common mistakes, quick check) using your uploaded material where it finds matching passages. The level follows your results on this topic. AI can make mistakes: check important steps.</p>
        {!getAiKey() ? <p className="text-sm">Add your free Gemini key in <Link className="underline" to="/settings">Settings</Link> to use this.</p> : <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" disabled={lBusy} onClick={teach}>{lBusy ? "Writing your lesson… (up to a minute)" : lesson ? "Write a new lesson" : "Teach me this topic"}</button>
          <button className="btn" disabled={pBusy} onClick={practise}>{pBusy ? "Writing questions…" : `Add 5 ${level} practice questions`}</button>
          {lesson && <button className="btn btn-danger" onClick={() => confirm("Delete this lesson?") && deleteLesson(topic.id)}>Delete lesson</button>}</div>}
        {lErr && <p role="alert" className="text-sm text-bad">{lErr}</p>}{lMsg && <p role="status" className="text-sm text-good">{lMsg} <Link className="underline" to={`/practice?topic=${topic.id}`}>Practise now</Link></p>}
        {lesson && <div className="space-y-2 rounded-xl border border-line p-3"><div className="flex flex-wrap gap-1 text-xs text-muted"><span className="chip">AI-written · {lesson.level} level · {new Date(lesson.createdAt).toLocaleDateString()}</span>{lesson.sources.map((x) => <span key={x} className="chip">{x}</span>)}</div><Markdown text={lesson.markdown} /></div>}
      </Card>}
      {topic && <Card className="space-y-2"><h2 className="font-semibold">From your study material</h2>
        {!examDocs.length ? <Empty title="No documents uploaded">Upload a PDF, Word or text file in <Link className="underline" to="/materials">Study Materials</Link> to see matching passages here.</Empty>
          : busy ? <p className="text-sm text-muted">Searching your documents…</p> : hits.length ? <ul className="space-y-2">{hits.map((h, i) => <li key={i} className="rounded-xl border border-line p-2.5 text-sm"><span className="chip mr-2">{h.doc} · {h.kind === "pdf" ? "page" : "section"} {h.page}</span>{h.text}</li>)}</ul>
          : <p className="text-sm text-muted">No passage mentions “{topic.name}” word for word. Try renaming the topic to match your material, or search the document in Study Materials.</p>}
      </Card>}
      <p className="text-xs text-muted">Lessons and questions use your free Gemini key (Settings). Questions you ask in the AI Assistant are step-by-step explanations too.</p>
    </div>
  );
}
