import { useParams } from "react-router-dom";
import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, Lock, LockOpen, Plus, Trash2 } from "lucide-react";
import { Card, Empty } from "../components/ui.tsx";
import { useApp } from "../store.tsx";
import { patchExam, saveSubjects } from "../lib/actions.ts";
import { reorderTo, moveItem, newChapter, newSubject, newTopic, PRIORITIES, type Chapter, type Priority, type Subject, type Topic } from "../lib/model.ts";

const STYLE: Record<Priority, string> = { highest: "text-bad", high: "text-warn", medium: "text-cyan", low: "text-muted" };

export default function ExamDetail() {
  const { id } = useParams();
  const { exams } = useApp();
  const exam = exams.find((e) => e.id === id);
  const drag = useRef<{ kind: string; id: string } | null>(null);
  const [err, setErr] = useState(""); const [open, setOpen] = useState<Record<string, boolean>>({});
  if (!exam) return <Card className="mx-auto mt-10 max-w-md text-center"><h1 className="text-xl font-bold">Examination not found</h1></Card>;

  const save = async (subjects: Subject[]) => { setErr(""); try { await saveSubjects(exam.id, subjects); } catch (e) { setErr((e as Error).message); } };
  const subs = exam.subjects;
  const mapSub = (sid: string, fn: (s: Subject) => Subject) => save(subs.map((s) => (s.id === sid ? fn(s) : s)));
  const mapChap = (sid: string, cid: string, fn: (c: Chapter) => Chapter) => mapSub(sid, (s) => ({ ...s, chapters: s.chapters.map((c) => (c.id === cid ? fn(c) : c)) }));
  const mapTopic = (sid: string, cid: string, tid: string, fn: (t: Topic) => Topic) => mapChap(sid, cid, (c) => ({ ...c, topics: c.topics.map((t) => (t.id === tid ? fn(t) : t)) }));
  const dnd = (kind: string, id: string, onDrop: (from: string) => void) => ({
    draggable: true, onDragStart: (e: React.DragEvent) => { e.stopPropagation(); drag.current = { kind, id }; e.dataTransfer.effectAllowed = "move"; },
    onDragOver: (e: React.DragEvent) => { if (drag.current?.kind === kind) { e.preventDefault(); e.stopPropagation(); } },
    onDrop: (e: React.DragEvent) => { if (drag.current?.kind !== kind) return; e.preventDefault(); e.stopPropagation(); const f = drag.current.id; drag.current = null; if (f !== id) onDrop(f); },
  });
  const ask = (label: string, cur = "") => prompt(label, cur)?.trim().slice(0, 160) || null;

  const Prio = ({ item, onChange }: { item: { priority: Priority; locked: boolean }; onChange: (p: { priority?: Priority; locked?: boolean }) => void }) => (
    <>
      <select className={`input !w-auto !py-1 text-xs ${STYLE[item.priority]}`} value={item.priority} aria-label="Priority" onChange={(e) => onChange({ priority: e.target.value as Priority })}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select>
      <button className="btn !p-1.5" title={item.locked ? "Unlock priority" : "Lock priority"} aria-label="Toggle priority lock" onClick={() => onChange({ locked: !item.locked })}>{item.locked ? <Lock size={13} className="text-cyan" /> : <LockOpen size={13} />}</button>
    </>
  );
  const Move = ({ onMove }: { onMove: (d: "up" | "down") => void }) => (<><button className="btn !p-1.5" aria-label="Move up" onClick={() => onMove("up")}><ArrowUp size={13} /></button><button className="btn !p-1.5" aria-label="Move down" onClick={() => onMove("down")}><ArrowDown size={13} /></button></>);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{exam.name}</h1><p className="text-sm text-muted">Syllabus, priorities and examination details.{exam.status === "archived" && " (Archived)"}</p></div>
        <button className="btn btn-primary" onClick={() => { const n = ask("New subject name"); if (n) save([...subs, newSubject(n)]); }}><Plus size={16} /> Add subject</button>
      </div>
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
      <Card>
        <form className="grid gap-4 md:grid-cols-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const sc = String(f.get("score"));
          patchExam(exam.id, { name: String(f.get("name")).trim().slice(0, 120) || exam.name, examDate: String(f.get("date")) || null, targetScore: sc ? Number(sc) : null }).catch((x) => setErr(x.message)); }}>
          <div><label className="label" htmlFor="en">Name</label><input id="en" name="name" className="input" defaultValue={exam.name} required /></div>
          <div><label className="label" htmlFor="ed">Examination date</label><input id="ed" name="date" type="date" className="input" defaultValue={exam.examDate ?? ""} /></div>
          <div><label className="label" htmlFor="et">Target score</label><input id="et" name="score" type="number" step="0.01" min={0} className="input" defaultValue={exam.targetScore ?? ""} /></div>
          <div className="flex items-end"><button className="btn w-full justify-center">Save details</button></div>
        </form>
      </Card>

      {subs.length === 0 ? <Empty title="No subjects yet">Add subjects such as Mathematics or Reasoning, then chapters and topics.</Empty> : subs.map((s) => (
        <Card key={s.id} className="space-y-3"><div className="space-y-3" {...dnd("subject", s.id, (f) => save(reorderTo(subs, f, s.id)))}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex-1 text-lg font-semibold">{s.name}</h2>
            <Move onMove={(d) => save(moveItem(subs, s.id, d))} />
            <button className="btn !px-2.5 !py-1.5 text-xs" onClick={() => { const n = ask("Rename subject", s.name); if (n) mapSub(s.id, (x) => ({ ...x, name: n })); }}>Rename</button>
            <button className="btn !px-2.5 !py-1.5 text-xs" onClick={() => { const n = ask("New chapter name"); if (n) mapSub(s.id, (x) => ({ ...x, chapters: [...x.chapters, newChapter(n)] })); }}><Plus size={13} /> Chapter</button>
            <button className="btn btn-danger !p-1.5" aria-label="Delete subject" onClick={() => { if (confirm(`Delete "${s.name}" and everything inside it?`)) save(subs.filter((x) => x.id !== s.id)); }}><Trash2 size={13} /></button>
          </div>
          {s.chapters.length === 0 && <p className="text-xs text-muted">No chapters yet.</p>}
          {s.chapters.map((c) => (
            <div key={c.id} className="rounded-xl border border-line p-3" {...dnd("chapter:" + s.id, c.id, (f) => mapSub(s.id, (x) => ({ ...x, chapters: reorderTo(x.chapters, f, c.id) })))}>
              <div className="flex flex-wrap items-center gap-2">
                <button className="flex flex-1 items-center gap-1 text-left font-medium" onClick={() => setOpen((o) => ({ ...o, [c.id]: !o[c.id] }))} aria-expanded={!!open[c.id]}>
                  <ChevronRight size={16} className={`transition ${open[c.id] ? "rotate-90" : ""}`} />{c.name}<span className="chip ml-2">{c.topics.length} topics</span></button>
                <Prio item={c} onChange={(p) => mapChap(s.id, c.id, (x) => ({ ...x, ...p }))} />
                <Move onMove={(d) => mapSub(s.id, (x) => ({ ...x, chapters: moveItem(x.chapters, c.id, d) }))} />
                <button className="btn !px-2.5 !py-1.5 text-xs" onClick={() => { const n = ask("New topic name"); if (n) { setOpen((o) => ({ ...o, [c.id]: true })); mapChap(s.id, c.id, (x) => ({ ...x, topics: [...x.topics, newTopic(n)] })); } }}><Plus size={13} /> Topic</button>
                <button className="btn !px-2.5 !py-1.5 text-xs" onClick={() => { const n = ask("Rename chapter", c.name); if (n) mapChap(s.id, c.id, (x) => ({ ...x, name: n })); }}>Rename</button>
                <button className="btn btn-danger !p-1.5" aria-label="Delete chapter" onClick={() => { if (confirm(`Delete "${c.name}" and its topics?`)) mapSub(s.id, (x) => ({ ...x, chapters: x.chapters.filter((y) => y.id !== c.id) })); }}><Trash2 size={13} /></button>
              </div>
              {open[c.id] && (
                <ul className="mt-3 space-y-1.5 border-l border-line pl-3">
                  {c.topics.length === 0 && <li className="text-xs text-muted">No topics yet.</li>}
                  {c.topics.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center gap-2 text-sm" {...dnd("topic:" + c.id, t.id, (f) => mapChap(s.id, c.id, (x) => ({ ...x, topics: reorderTo(x.topics, f, t.id) })))}>
                      <span className="cursor-grab select-none text-muted" title="Drag to reorder" aria-hidden>⠿</span>
                      <span className="flex-1">{t.name}</span><span className="chip">{t.status.replace("_", " ")}</span>
                      <Prio item={t} onChange={(p) => mapTopic(s.id, c.id, t.id, (x) => ({ ...x, ...p }))} />
                      <Move onMove={(d) => mapChap(s.id, c.id, (x) => ({ ...x, topics: moveItem(x.topics, t.id, d) }))} />
                      <button className="btn !px-2 !py-1 text-xs" onClick={() => { const n = ask("Rename topic", t.name); if (n) mapTopic(s.id, c.id, t.id, (x) => ({ ...x, name: n })); }}>Rename</button>
                      <button className="btn btn-danger !p-1.5" aria-label="Delete topic" onClick={() => { if (confirm(`Delete "${t.name}"?`)) mapChap(s.id, c.id, (x) => ({ ...x, topics: x.topics.filter((y) => y.id !== t.id) })); }}><Trash2 size={13} /></button>
                    </li>))}
                </ul>
              )}
            </div>
          ))}
        </div></Card>
      ))}
      <p className="text-xs text-muted">Priorities here are your own. Drag a subject, chapter or topic (⠿) to reorder it; arrow buttons also work. Order breaks ties inside the same priority when the planner schedules topics.</p>
    </div>
  );
}
