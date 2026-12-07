import { useState } from "react";
import { Plus } from "lucide-react";
import { addCustomTask } from "../lib/actions.ts";

export function AddTask({ examId, date }: { examId: string; date: string }) {
  const [title, setTitle] = useState(""); const [min, setMin] = useState(30); const [err, setErr] = useState("");
  return (
    <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={async (e) => { e.preventDefault(); setErr(""); if (!title.trim()) return;
      try { await addCustomTask(examId, date, title, min); setTitle(""); } catch (x) { setErr((x as Error).message); } }}>
      <div className="min-w-40 flex-1"><label className="label" htmlFor="at">Add your own task for {date}</label><input id="at" className="input" value={title} maxLength={160} placeholder="e.g. Solve previous-year paper" onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="w-24"><label className="label" htmlFor="am">Minutes</label><input id="am" type="number" min={5} max={600} className="input" value={min} onChange={(e) => setMin(Number(e.target.value))} /></div>
      <button className="btn"><Plus size={14} /> Add</button>
      {err && <p role="alert" className="w-full text-xs text-bad">{err}</p>}
    </form>
  );
}
