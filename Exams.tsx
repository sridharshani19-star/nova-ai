import { Link } from "react-router-dom";
import { useState } from "react";
import { Archive, Copy, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { Card, Empty } from "../components/ui.tsx";
import { useApp } from "../store.tsx";
import { createExam, duplicateExam, patchExam, removeExam } from "../lib/actions.ts";
import { countTopics, daysUntil } from "../lib/model.ts";

export default function Exams() {
  const { exams, activeExam } = useApp();
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState("");
  const [archived, setArchived] = useState(false);
  const act = async (fn: () => Promise<unknown>) => { setErr(""); try { await fn(); } catch (e) { setErr((e as Error).message); } };

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const score = String(f.get("score") ?? "");
    await act(async () => {
      await createExam({ name: String(f.get("name")), examDate: String(f.get("date") ?? "") || null, targetScore: score ? Number(score) : null,
        subjects: String(f.get("subjects") ?? "").split(",") }, exams.filter((x) => x.status === "active").length === 0);
      setCreating(false);
    });
  }
  const visible = exams.filter((e) => e.status === (archived ? "archived" : "active"));
  const archivedCount = exams.filter((e) => e.status === "archived").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">My Examinations</h1><p className="text-sm text-muted">Each examination is an independent preparation environment.</p></div>
        <div className="flex gap-2">
          {archivedCount > 0 && <button className="btn" onClick={() => setArchived((s) => !s)}>{archived ? "Show active" : `Archived (${archivedCount})`}</button>}
          <button className="btn btn-primary" onClick={() => setCreating((s) => !s)}><Plus size={16} /> New examination</button>
        </div>
      </div>
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
      {creating && (
        <Card><form onSubmit={create} className="grid gap-4 md:grid-cols-2">
          <div><label className="label" htmlFor="n">Name</label><input id="n" name="name" className="input" required maxLength={120} placeholder="e.g. RRB NTPC" /></div>
          <div><label className="label" htmlFor="s">Subjects (comma separated, optional)</label><input id="s" name="subjects" className="input" placeholder="Mathematics, Reasoning, General Knowledge" /></div>
          <div><label className="label" htmlFor="d">Examination date (optional)</label><input id="d" name="date" type="date" className="input" /></div>
          <div><label className="label" htmlFor="t">Target score (optional)</label><input id="t" name="score" type="number" min={0} step="0.01" className="input" /></div>
          <div className="flex gap-2 md:col-span-2"><button className="btn btn-primary">Create</button><button type="button" className="btn" onClick={() => setCreating(false)}>Cancel</button></div>
        </form></Card>
      )}
      {visible.length === 0 ? <Empty title={archived ? "No archived examinations" : "No examinations yet"}>Create one to start building your syllabus.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((e) => {
            const left = daysUntil(e.examDate);
            return (
              <Card key={e.id} className="glass-hover flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2"><Link to={`/exams/${e.id}`} className="text-lg font-semibold hover:text-cyan">{e.name}</Link>{e.id === activeExam?.id && <span className="chip text-cyan">Active</span>}</div>
                <div className="flex flex-wrap gap-2 text-xs text-muted">
                  <span className="chip">{e.subjects.length} subject{e.subjects.length === 1 ? "" : "s"}</span><span className="chip">{countTopics(e.subjects)} topic{countTopics(e.subjects) === 1 ? "" : "s"}</span>
                  {e.examDate && <span className="chip">{e.examDate}{left !== null && left >= 0 ? ` · ${left}d left` : ""}</span>}{e.targetScore != null && <span className="chip">Target {e.targetScore}</span>}
                </div>
                <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                  <button className="btn !px-2.5 !py-1.5 text-xs" onClick={() => { const n = prompt("Rename examination", e.name)?.trim(); if (n) act(() => patchExam(e.id, { name: n.slice(0, 120) })); }}><Pencil size={13} /> Rename</button>
                  <button className="btn !px-2.5 !py-1.5 text-xs" onClick={() => act(() => duplicateExam(e))}><Copy size={13} /> Duplicate</button>
                  <button className="btn !px-2.5 !py-1.5 text-xs" onClick={() => act(() => patchExam(e.id, { status: e.status === "active" ? "archived" : "active" }))}>{e.status === "active" ? <><Archive size={13} /> Archive</> : <><Undo2 size={13} /> Restore</>}</button>
                  <button className="btn btn-danger !px-2.5 !py-1.5 text-xs" onClick={() => { if (confirm(`Delete "${e.name}" and everything inside it? This cannot be undone.`)) act(() => removeExam(e.id)); }}><Trash2 size={13} /> Delete</button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
