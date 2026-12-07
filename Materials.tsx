import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, ListChecks, Search, Trash2, Upload } from "lucide-react";
import { Card, Empty } from "../components/ui.tsx";
import { useApp, type DocMeta } from "../store.tsx";
import { addQuestions, deleteDocument, deleteQuestion, loadDocumentPages, saveDocument, saveSubjects } from "../lib/actions.ts";
import { extractQuestions, type Extracted } from "../lib/extract.ts";
import { readFile } from "../lib/pdfRead.ts";
import { mergeHeadings, snippets } from "../lib/pdfText.ts";

const mb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function Materials() {
  const { activeExam: exam, docs } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [prog, setProg] = useState<string>(""); const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const [openId, setOpenId] = useState<string | null>(null); const [tab, setTab] = useState<"headings" | "search" | "questions">("headings"); const [issues, setIssues] = useState<string[]>([]);
  const mine = useMemo(() => docs.filter((d) => exam && d.examId === exam.id), [docs, exam]);
  const open = mine.find((d) => d.id === openId) ?? null;

  if (!exam) return <Card className="mx-auto mt-10 max-w-md text-center"><h1 className="text-xl font-bold">No active examination</h1><p className="mt-2 text-sm text-muted">Create an examination first, then upload its study material.</p><Link className="btn btn-primary mt-4 inline-flex" to="/exams">Go to examinations</Link></Card>;

  const upload = async (file: File) => {
    setErr(""); setOk(""); setIssues([]);
    try {
      setProg("Reading file…");
      const p = await readFile(file, (d, t, ph) => setProg(ph === "ocr" ? `Reading picture page ${d} of ${t} (text recognition, please keep this tab open)…` : `Reading page ${d} of ${t}…`));
      setProg("Saving text…");
      const id = await saveDocument({ name: file.name, size: file.size, kind: p.kind, examId: exam.id, pages: p.pages, headings: p.headings });
      setIssues(p.issues); setOk(`Saved “${file.name}”: ${p.pages.length} ${p.kind === "pdf" ? "pages" : "sections"}${p.ocrPages ? `, ${p.ocrPages} read with text recognition` : ""}, ${p.headings.length} possible headings found. Open it and use “Questions” to pull out its questions.`); setOpenId(id); setTab("headings");
    } catch (e) { setErr((e as Error).message); }
    setProg(""); if (input.current) input.current.value = "";
  };

  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold">Study Materials</h1>
        <p className="text-sm text-muted">{exam.name}. Upload a PDF (scanned too), Word, Excel, CSV or text file. NOVA reads it inside your browser, lists the headings it finds, pulls out the questions with their page numbers, and lets you search it. Only the extracted text is saved, not the original file.</p></div>
      <Card className="space-y-3">
        <label className="label" htmlFor="file">Choose a PDF (scanned PDFs too), Word, Excel (.xlsx), CSV or TXT file (up to 60 MB, 600 pages)</label>
        <div className="flex flex-wrap items-center gap-3">
          <input id="file" ref={input} type="file" accept=".pdf,.docx,.xlsx,.csv,.txt" disabled={!!prog} className="input max-w-sm" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          {prog && <span className="flex items-center gap-2 text-sm text-cyan"><Upload size={15} /> {prog}</span>}
        </div>
        <p className="text-xs text-muted">Scanned pages are read with free text recognition on your device. The first scan downloads about 10 MB of language data and needs internet; large scans are slow (up to 150 picture pages per file). Handwriting and poor scans may be misread, so check important answers. PowerPoint, image files and keeping the original file are not available.</p>
        {issues.length > 0 && <div role="alert" className="rounded-xl border border-warn/50 p-3 text-sm"><b>Please check this file:</b><ul className="mt-1 list-disc space-y-1 pl-5">{issues.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
        {err && <p role="alert" className="text-sm text-bad">{err}</p>}{ok && <p role="status" className="text-sm text-good">{ok}</p>}
      </Card>

      {mine.length === 0 ? <Empty title="No documents yet">Upload your first file above.</Empty> : (
        <Card><h2 className="mb-3 font-semibold">Your documents</h2>
          <ul className="space-y-2">{mine.map((d) => (
            <li key={d.id} className={`flex flex-wrap items-center gap-2 rounded-xl border p-2.5 ${d.id === openId ? "border-cyan" : "border-line"}`}>
              <FileText size={16} className="text-cyan" /><div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{d.name}</div><div className="text-xs text-muted">{d.pages} {d.kind === "pdf" ? "pages" : "sections"} · {mb(d.size)} · {d.headings.length} headings</div></div>
              <button className="btn !px-2.5 !py-1.5 text-xs" onClick={() => { setOpenId(d.id === openId ? null : d.id); setTab("headings"); }}>{d.id === openId ? "Close" : "Open"}</button>
              <button className="btn btn-danger !p-1.5" aria-label={`Delete ${d.name}`} onClick={async () => { if (confirm(`Delete "${d.name}" and its saved text?`)) { try { await deleteDocument(d.id); if (openId === d.id) setOpenId(null); } catch (e) { setErr((e as Error).message); } } }}><Trash2 size={13} /></button>
            </li>))}</ul></Card>)}

      {open && (
        <Card className="space-y-3">
          <div className="flex gap-2"><button className={`btn ${tab === "headings" ? "btn-primary" : ""}`} onClick={() => setTab("headings")}><ListChecks size={14} /> Headings</button><button className={`btn ${tab === "questions" ? "btn-primary" : ""}`} onClick={() => setTab("questions")}><ListChecks size={14} /> Questions</button><button className={`btn ${tab === "search" ? "btn-primary" : ""}`} onClick={() => setTab("search")}><Search size={14} /> Search</button></div>
          {tab === "headings" ? <Headings doc={open} /> : tab === "questions" ? <QuestionsTab doc={open} /> : <SearchTab doc={open} />}
        </Card>)}
    </div>
  );
}

function Headings({ doc }: { doc: DocMeta }) {
  const { activeExam: exam } = useApp();
  const [sel, setSel] = useState<Set<number>>(new Set()); const [subj, setSubj] = useState(exam?.subjects[0]?.id ?? ""); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  if (!exam) return null;
  const toggle = (i: number) => setSel((s) => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n; });
  const add = async () => {
    setErr(""); setMsg(""); const s = exam.subjects.find((x) => x.id === subj); if (!s) return setErr("Pick a subject first. Add one in your syllabus if the list is empty.");
    try {
      const r = mergeHeadings(s, doc.headings, sel);
      await saveSubjects(exam.id, exam.subjects.map((x) => (x.id === s.id ? r.subject : x)));
      setMsg(`Added ${r.chapters} chapter${r.chapters === 1 ? "" : "s"} and ${r.topics} topic${r.topics === 1 ? "" : "s"} to ${s.name}.`); setSel(new Set());
    } catch (e) { setErr((e as Error).message); }
  };
  if (!doc.headings.length) return <Empty title="No headings detected">This file has no clearly larger heading text. You can still search it, or add topics by hand in your syllabus.</Empty>;
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">These are guesses based on text size and wording. Tick the ones that are real chapters or topics. Larger headings become chapters; smaller ones become topics under the chapter above them.</p>
      <div className="flex flex-wrap items-end gap-2">
        <div><label className="label" htmlFor="subj">Add to subject</label>
          <select id="subj" className="input" value={subj} onChange={(e) => setSubj(e.target.value)}>{exam.subjects.length === 0 && <option value="">No subjects yet</option>}{exam.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        <button className="btn btn-primary" disabled={!sel.size} onClick={add}>Add {sel.size || ""} selected to syllabus</button>
        <button className="btn" onClick={() => setSel(new Set(doc.headings.map((_, i) => i)))}>Select all</button><button className="btn" onClick={() => setSel(new Set())}>Clear</button>
      </div>
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}{msg && <p role="status" className="text-sm text-good">{msg} <Link className="underline" to={`/exams/${exam.id}`}>Open syllabus</Link></p>}
      <ul className="max-h-96 space-y-1 overflow-auto pr-1">{doc.headings.map((h, i) => (
        <li key={i}><label className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-cyan/5 ${h.tier === 2 ? "ml-5" : "font-semibold"}`}>
          <input type="checkbox" checked={sel.has(i)} onChange={() => toggle(i)} /><span className="flex-1">{h.text}</span><span className="chip">{doc.kind === "pdf" ? "page" : "section"} {h.page}</span></label></li>))}</ul>
    </div>
  );
}

function SearchTab({ doc }: { doc: DocMeta }) {
  const [pages, setPages] = useState<string[] | null>(null); const [term, setTerm] = useState(""); const [err, setErr] = useState("");
  const run = async () => { setErr(""); try { if (!pages) setPages(await loadDocumentPages(doc.id)); } catch (e) { setErr((e as Error).message); } };
  const hits = pages ? snippets(pages, term) : [];
  return (
    <div className="space-y-3">
      <div className="flex gap-2"><input aria-label="Search in document" className="input" placeholder="Search words in this document" value={term} onFocus={run} onChange={(e) => { setTerm(e.target.value); run(); }} /></div>
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
      {term.trim().length >= 2 && pages && (hits.length ? <ul className="space-y-2">{hits.map((h, i) => <li key={i} className="rounded-xl border border-line p-2.5 text-sm"><span className="chip mr-2">{doc.kind === "pdf" ? "page" : "section"} {h.page}</span>{h.text}</li>)}</ul> : <p className="text-sm text-muted">No matches.</p>)}
    </div>
  );
}

function QuestionsTab({ doc }: { doc: DocMeta }) {
  const { activeExam: exam, questions } = useApp();
  const [subj, setSubj] = useState(exam?.subjects[0]?.id ?? ""); const [res, setRes] = useState<{ items: Extracted[]; withoutAnswer: number; found: number; garbled: number } | null>(null);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  if (!exam) return null;
  const label = doc.kind === "pdf" ? "page" : "section";
  const scan = async () => { setErr(""); setMsg(""); setBusy(true); try { setRes(extractQuestions(await loadDocumentPages(doc.id))); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  const mineQs = questions.filter((q) => q.examId === exam.id && (q.sourceNote ?? "").startsWith(`${doc.name}, `));
  const removeAll = async () => {
    if (!confirm(`Remove the ${mineQs.length} questions NOVA added from "${doc.name}" to your Question bank? Your documents and test history stay.`)) return;
    setErr(""); setBusy(true); try { for (const q of mineQs) await deleteQuestion(q.id); setMsg(`Removed ${mineQs.length} questions from the Question bank.`); } catch (e) { setErr((e as Error).message); } setBusy(false);
  };
  const save = async () => {
    if (!res) return; const s = exam.subjects.find((x) => x.id === subj); if (!s) return setErr("Pick a subject first.");
    setErr(""); setBusy(true);
    try {
      const have = new Set(questions.filter((q) => q.examId === exam.id).map((q) => `${q.sourceNote}|${q.text}|${q.options.join("|")}`)); const byPage = new Map<number, Extracted[]>(); let added = 0;
      for (const it of res.items) { const note = `${doc.name}, ${label} ${it.page}`; if (have.has(`${note}|${it.text}|${it.options.join("|")}`)) continue; (byPage.get(it.page) ?? byPage.set(it.page, []).get(it.page)!).push(it); }
      for (const [page, list] of byPage) { await addQuestions(exam.id, list.map(({ text, options, answer, explanation }) => ({ text, options, answer, explanation })), { subjectId: s.id, subjectName: s.name, chapterName: "General", topicName: "General", difficulty: "intermediate", source: "own", sourceNote: `${doc.name}, ${label} ${page}` }); added += list.length; }
      setMsg(added ? `Added ${added} question${added === 1 ? "" : "s"} to your Question bank, each with its ${label} number.` : "These questions are already in your Question bank.");
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">NOVA looks for numbered multiple-choice questions that have options and an answer (written next to the question or in an “Answer key” list). It only keeps questions really found in your file. It does not guess answers.</p>
      <button className="btn btn-primary" disabled={busy} onClick={scan}>{busy && !res ? "Scanning…" : "Find questions in this file"}</button>
      {mineQs.length > 0 && <button className="btn btn-danger ml-2" disabled={busy} onClick={removeAll}>Remove the {mineQs.length} questions already added from this file</button>}
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}{msg && <p role="status" className="text-sm text-good">{msg} <Link className="underline" to="/practice">Open Practice Zone</Link></p>}
      {res && <div className="space-y-3">
        <p className="text-sm">Found {res.found} question{res.found === 1 ? "" : "s"}: <b>{res.items.length}</b> with an answer{res.withoutAnswer ? `, ${res.withoutAnswer} skipped because no answer was found` : ""}{res.garbled ? `. ${res.garbled} look odd (marked “check”); compare them with your PDF` : ""}.</p>
        {res.items.length > 0 && <div className="flex flex-wrap items-end gap-2"><div><label className="label" htmlFor="qsubj">Add to subject</label><select id="qsubj" className="input" value={subj} onChange={(e) => setSubj(e.target.value)}>{exam.subjects.length === 0 && <option value="">No subjects yet</option>}{exam.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <button className="btn btn-primary" disabled={busy} onClick={save}>Add {res.items.length} to Question bank</button></div>}
        <ul className="max-h-80 space-y-2 overflow-auto pr-1">{res.items.slice(0, 50).map((q, i) => <li key={i} className="rounded-xl border border-line p-2.5 text-sm"><span className="chip mr-2">{label} {q.page}</span>{q.check && <span className="chip mr-2 !border-warn/60">check</span>}{q.text}<div className="mt-1 text-xs text-muted">{q.options.map((o, k) => `${String.fromCharCode(65 + k)}) ${o}`).join("   ")} · Answer: {String.fromCharCode(65 + q.answer)}</div></li>)}</ul>
        {res.items.length > 50 && <p className="text-xs text-muted">Showing the first 50 of {res.items.length}.</p>}
      </div>}
    </div>
  );
}
