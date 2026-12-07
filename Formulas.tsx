import { useMemo, useRef, useState } from "react";
import { Bookmark, Eye, Pencil, Trash2 } from "lucide-react";
import { Card, Empty } from "../components/ui.tsx";
import { NoExam } from "../components/NoExam.tsx";
import { ScopePicker, scopeNames } from "../components/ScopePicker.tsx";
import { useApp } from "../store.tsx";
import { deleteFormula, importRules, saveFormula, setBookmark } from "../lib/actions.ts";
import type { Formula } from "../lib/content.ts";
import type { Scope } from "../lib/quiz.ts";

const blank = { title: "", body: "", shortcut: "", example: "", kind: "formula" as Formula["kind"] };
export default function Formulas() {
  const { activeExam: exam, formulas } = useApp();
  const [sc, setSc] = useState<Scope>({}); const [f, setF] = useState(blank); const [editing, setEditing] = useState<Formula | null>(null);
  const [q, setQ] = useState(""); const [onlyBm, setOnlyBm] = useState(false); const [kind, setKind] = useState<"all" | "formula" | "trick">("all"); const [revision, setRevision] = useState(false); const [shown, setShown] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [coll, setColl] = useState("147 Rules & Tricks"); const [rules, setRules] = useState(""); const file = useRef<HTMLInputElement>(null);
  const mine = useMemo(() => formulas.filter((x) => exam && x.examId === exam.id), [formulas, exam]);
  const names = exam ? scopeNames(exam, sc) : { subjectName: "", chapterName: "", topicName: "" };
  const list = useMemo(() => { const t = q.trim().toLowerCase();
    return mine.filter((x) => (!onlyBm || x.bookmarked) && (kind === "all" || x.kind === kind) && (!names.subjectName || x.subjectName === names.subjectName) && (!names.chapterName || x.chapterName === names.chapterName) && (!names.topicName || x.topicName === names.topicName)
      && (!t || [x.title, x.body, x.shortcut, x.example, x.topicName, x.collection ?? ""].some((s) => s.toLowerCase().includes(t)))); }, [mine, q, onlyBm, kind, names.subjectName, names.chapterName, names.topicName]);
  if (!exam) return <NoExam what="the formula library" />;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setMsg(""); if (!f.title.trim() || !f.body.trim()) return setErr("Enter a title and the formula or trick.");
    try { await saveFormula({ ...(editing && { id: editing.id, createdAt: editing.createdAt, bookmarked: editing.bookmarked, ...(editing.collection && { collection: editing.collection }) }), examId: exam.id, kind: f.kind, ...names, title: f.title.trim().slice(0, 120), body: f.body.trim().slice(0, 2000), shortcut: f.shortcut.trim().slice(0, 1000), example: f.example.trim().slice(0, 1500) });
      setF(blank); setEditing(null); setMsg("Saved."); } catch (x) { setErr((x as Error).message); }
  };
  const edit = (x: Formula) => { setEditing(x); setF({ title: x.title, body: x.body, shortcut: x.shortcut, example: x.example, kind: x.kind }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const doImport = async (txt: string) => { setErr(""); setMsg(""); try { const n = await importRules(exam.id, coll.trim() || "Rules", txt.split(/\r?\n/)); setMsg(n ? `Imported ${n} items into “${coll}”.` : "Nothing to import."); if (n) setRules(""); } catch (x) { setErr((x as Error).message); } };
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold">Formula & Tricks Library</h1><p className="text-sm text-muted">{exam.name}. Organised by subject, chapter and topic. Everything here is written or imported by you.</p></div>
      <Card className="space-y-3"><h2 className="font-semibold">{editing ? "Edit entry" : "Add a formula or trick"}</h2>
        <ScopePicker exam={exam} value={sc} onChange={setSc} idp="fm" />
        <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
          <div><label className="label" htmlFor="ft">Title</label><input id="ft" className="input" maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div><label className="label" htmlFor="fk">Type</label><select id="fk" className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Formula["kind"] })}><option value="formula">Formula</option><option value="trick">Calculation trick</option></select></div>
          <div className="md:col-span-2"><label className="label" htmlFor="fb">Formula / trick</label><textarea id="fb" rows={2} className="input" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></div>
          <div><label className="label" htmlFor="fs">My shortcut (optional)</label><textarea id="fs" rows={2} className="input" value={f.shortcut} onChange={(e) => setF({ ...f, shortcut: e.target.value })} /></div>
          <div><label className="label" htmlFor="fe">Worked example (optional)</label><textarea id="fe" rows={2} className="input" value={f.example} onChange={(e) => setF({ ...f, example: e.target.value })} /></div>
          <div className="flex gap-2 md:col-span-2"><button className="btn btn-primary">{editing ? "Save changes" : "Add"}</button>{editing && <button type="button" className="btn" onClick={() => { setEditing(null); setF(blank); }}>Cancel</button>}</div>
        </form>
        {err && <p role="alert" className="text-sm text-bad">{err}</p>}{msg && <p role="status" className="text-sm text-good">{msg}</p>}
      </Card>
      <Card className="space-y-3"><div className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1"><label className="label" htmlFor="fq">Search</label><input id="fq" className="input" placeholder="Search formulas, tricks, topics" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select aria-label="Type" className="input !w-auto" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}><option value="all">All types</option><option value="formula">Formulas</option><option value="trick">Tricks</option></select>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={onlyBm} onChange={(e) => setOnlyBm(e.target.checked)} /> Bookmarked</label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={revision} onChange={(e) => { setRevision(e.target.checked); setShown(new Set()); }} /> Revision mode</label></div>
        {list.length === 0 ? <Empty title={mine.length ? "No matches" : "Library is empty"}>{mine.length ? "Try a different search or filter." : "Add your first formula above or import a list below."}</Empty> :
          <ul className="space-y-2">{list.map((x) => (
            <li key={x.id} className="rounded-xl border border-line p-3 text-sm"><div className="flex flex-wrap items-start gap-2"><div className="min-w-0 flex-1"><div className="font-semibold">{x.title}</div>
              <div className="mt-0.5 flex flex-wrap gap-1 text-xs"><span className="chip">{x.kind}</span>{x.collection && <span className="chip">{x.collection}</span>}{[x.subjectName, x.chapterName, x.topicName].filter(Boolean).length > 0 && <span className="text-muted">{[x.subjectName, x.chapterName, x.topicName].filter(Boolean).join(" › ")}</span>}</div></div>
              <button className="btn !p-1.5" aria-label={x.bookmarked ? "Remove bookmark" : "Bookmark"} onClick={() => setBookmark(x.id, !x.bookmarked)}><Bookmark size={14} className={x.bookmarked ? "fill-cyan text-cyan" : ""} /></button>
              <button className="btn !p-1.5" aria-label="Edit" onClick={() => edit(x)}><Pencil size={14} /></button>
              <button className="btn btn-danger !p-1.5" aria-label="Delete" onClick={() => confirm(`Delete "${x.title}"?`) && deleteFormula(x.id)}><Trash2 size={14} /></button></div>
              {revision && !shown.has(x.id) ? <button className="btn mt-2 !px-2.5 !py-1.5 text-xs" onClick={() => setShown((s) => new Set(s).add(x.id))}><Eye size={13} /> Show answer</button> : <div className="mt-2 space-y-1"><p className="whitespace-pre-wrap">{x.body}</p>{x.shortcut && <p className="text-cyan">Shortcut: {x.shortcut}</p>}{x.example && <p className="text-muted">Example: {x.example}</p>}</div>}</li>))}</ul>}
      </Card>
      <Card className="space-y-2"><h2 className="font-semibold">Import a rules or tricks list</h2>
        <p className="text-sm text-muted">Have a list such as “147 Rules & Tricks”? Paste it or load a text file, one rule per line. NOVA does not include that content itself; it only stores what you give it.</p>
        <div><label className="label" htmlFor="fc">Collection name</label><input id="fc" className="input" maxLength={80} value={coll} onChange={(e) => setColl(e.target.value)} /></div>
        <textarea aria-label="Rules, one per line" rows={5} className="input" value={rules} onChange={(e) => setRules(e.target.value)} />
        <div className="flex flex-wrap gap-2"><button className="btn btn-primary" onClick={() => doImport(rules)}>Import pasted lines</button>
          <input ref={file} type="file" accept=".txt,text/plain" className="input max-w-xs" aria-label="Load rules from a text file" onChange={async (e) => { const fl = e.target.files?.[0]; if (fl) { await doImport(await fl.text()); if (file.current) file.current.value = ""; } }} /></div>
      </Card>
    </div>
  );
}
