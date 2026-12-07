import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bot, Plus, Send, Trash2 } from "lucide-react";
import { Card } from "../components/ui.tsx";
import Markdown from "../components/MarkdownLazy.tsx";
import { useApp } from "../store.tsx";
import { deleteConversation, loadDocumentPages, newConversationId, saveConversation } from "../lib/actions.ts";
import { askGemini, getAiKey, topPassages, type Msg } from "../lib/ai.ts";

export default function Assistant() {
  const { activeExam: exam, docs, conversations } = useApp(); const [sp] = useSearchParams();
  const [id, setId] = useState<string | null>(null); const [msgs, setMsgs] = useState<Msg[]>([]); const [text, setText] = useState(sp.get("ask") ?? "");
  const [useDocs, setUseDocs] = useState(true); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const cache = useRef(new Map<string, string[]>()); const end = useRef<HTMLDivElement>(null);
  const mine = useMemo(() => conversations.filter((c) => exam && c.examId === exam.id), [conversations, exam]);
  const examDocs = docs.filter((d) => exam && d.examId === exam.id);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, busy]);
  const hasKey = !!getAiKey();

  const send = async () => {
    const q = text.trim(); if (!q || busy || !exam) return; setErr(""); setBusy(true);
    const cid = id ?? newConversationId(); const prior = msgs; const withUser: Msg[] = [...prior, { role: "user", text: q }]; setMsgs(withUser); setText(""); if (!id) setId(cid);
    try {
      let passages: ReturnType<typeof topPassages> = [];
      if (useDocs && examDocs.length) {
        const pages = []; for (const d of examDocs.slice(0, 8)) { if (!cache.current.has(d.id)) { try { cache.current.set(d.id, await loadDocumentPages(d.id)); } catch { cache.current.set(d.id, []); } } pages.push({ doc: d.name, texts: cache.current.get(d.id)! }); }
        passages = topPassages(pages, q, 5);
      }
      const reply = await askGemini(prior, q, passages);
      const out: Msg[] = [...withUser, { role: "model", text: reply, ...(passages.length && { sources: passages.map((p) => `${p.doc}, page ${p.page}`) }) }]; setMsgs(out);
      const prev = conversations.find((c) => c.id === cid);
      await saveConversation({ id: cid, examId: exam.id, title: prev?.title ?? q.slice(0, 60), createdAt: prev?.createdAt ?? Date.now(), updatedAt: Date.now(), messages: out });
    } catch (e) { setErr((e as Error).message); setMsgs(prior); setText(q); }
    setBusy(false);
  };
  if (!exam) return <Card className="mx-auto mt-10 max-w-md text-center"><h1 className="text-xl font-bold">No active examination</h1><Link className="btn btn-primary mt-4 inline-flex" to="/exams">Go to examinations</Link></Card>;
  if (!hasKey) return (
    <Card className="mx-auto mt-6 max-w-xl space-y-3"><div className="flex items-center gap-2"><Bot className="text-cyan" /><h1 className="text-xl font-bold">AI Assistant needs your free Gemini key</h1></div>
      <ol className="list-decimal space-y-1 pl-5 text-sm"><li>Open <b>aistudio.google.com</b> and sign in with your Google account.</li><li>Click <b>Get API key</b>, then <b>Create API key</b>, and copy it.</li><li>Open NOVA <Link className="underline" to="/settings">Settings</Link>, paste it in the AI section and press Save.</li></ol>
      <p className="text-xs text-muted">The key stays in this browser only. It is not saved in NOVA’s database or on GitHub. Free usage has limits, and Google may use free-tier content to improve its products, so do not send private material.</p></Card>);
  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
      <Card className="space-y-2 !p-3"><button className="btn w-full justify-center" onClick={() => { setId(null); setMsgs([]); setErr(""); }}><Plus size={14} /> New chat</button>
        <ul className="max-h-[60vh] space-y-1 overflow-auto">{mine.map((c) => <li key={c.id} className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm ${c.id === id ? "bg-cyan/15" : "hover:bg-cyan/5"}`}>
          <button className="min-w-0 flex-1 truncate text-left" onClick={() => { setId(c.id); setMsgs(c.messages); setErr(""); }}>{c.title}</button>
          <button className="text-muted hover:text-bad" aria-label={`Delete chat ${c.title}`} onClick={() => { if (confirm("Delete this chat?")) { deleteConversation(c.id); if (id === c.id) { setId(null); setMsgs([]); } } }}><Trash2 size={13} /></button></li>)}
          {mine.length === 0 && <li className="px-2 text-xs text-muted">Your past chats appear here.</li>}</ul></Card>
      <div className="flex min-h-[70vh] flex-col gap-3">
        <div><h1 className="flex items-center gap-2 text-2xl font-bold"><Bot className="text-cyan" /> AI Assistant</h1><p className="text-sm text-muted">{exam.name}. Ask doubts, ask for step-by-step solutions, examples or practice questions. Answers can contain mistakes; check important facts and calculations.</p></div>
        <Card className="flex-1 space-y-3 overflow-auto !p-4" aria-live="polite">
          {msgs.length === 0 && <div className="text-sm text-muted"><p className="mb-2">Try:</p><div className="flex flex-wrap gap-2">{["Explain successive percentage step by step", "Give me 3 practice questions on ratio", "What is the shortcut for squares ending in 5?"].map((x) => <button key={x} className="chip" onClick={() => setText(x)}>{x}</button>)}</div></div>}
          {msgs.map((m, i) => <div key={i} className={`max-w-[92%] rounded-2xl px-3 py-2 text-sm ${m.role === "user" ? "ml-auto whitespace-pre-wrap bg-cyan/15" : "border border-line"}`}>{m.role === "user" ? m.text : <Markdown text={m.text} />}
            {m.sources && <div className="mt-2 flex flex-wrap gap-1">{[...new Set(m.sources)].map((s) => <span key={s} className="chip">{s}</span>)}</div>}</div>)}
          {busy && <div className="text-sm text-muted">Thinking…</div>}<div ref={end} /></Card>
        {err && <p role="alert" className="text-sm text-bad">{err}</p>}
        <div className="flex flex-wrap items-end gap-2"><textarea aria-label="Your question" rows={2} className="input min-w-0 flex-1" maxLength={2000} value={text} placeholder="Type your question…" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
          <button className="btn btn-primary" disabled={busy || !text.trim()} onClick={send}><Send size={15} /> Send</button></div>
        <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={useDocs} onChange={(e) => setUseDocs(e.target.checked)} /> Use my uploaded documents ({examDocs.length}) as reference. Matching passages are sent to Google with your question.</label>
        <p className="text-xs text-muted">Free-tier limits apply, so “unlimited” questions are not guaranteed. When the limit is reached, wait and try again.</p>
      </div>
    </div>
  );
}
