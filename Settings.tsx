import { useState } from "react";
import { Card } from "../components/ui.tsx";
import { useApp } from "../store.tsx";
import { DEFAULT_MODEL, getAiKey, getAiModel, setAiKey, setAiModel } from "../lib/ai.ts";
import { deleteAccount, exportAll, friendlyAuthError, updateSettings } from "../lib/actions.ts";

export default function Settings() {
  const { user, profile } = useApp();
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const [key, setKey] = useState(""); const [model, setModel] = useState(getAiModel()); const [aiMsg, setAiMsg] = useState(""); const hasKey = !!getAiKey();
  if (!profile) return null;
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setMsg(""); setErr("");
    const f = new FormData(e.currentTarget);
    try {
      await updateSettings({
        displayName: String(f.get("name")).trim().slice(0, 80) || profile!.displayName, language: f.get("language") as "en" | "ta",
        dailyTargetMin: Math.min(960, Math.max(10, Number(f.get("target")))), masteryPct: Math.min(100, Math.max(50, Number(f.get("mastery")))),
        previousShare: Math.min(90, Math.max(0, Number(f.get("share")))),
      });
      setMsg("Saved.");
    } catch (x) { setErr((x as Error).message); }
  }
  async function remove() {
    const pw = prompt("This permanently deletes your account and all data. Enter your password to confirm.");
    if (!pw) return;
    try { await deleteAccount(pw); } catch (x) { setErr(friendlyAuthError(x)); }
  }
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold">Settings</h1>
      <Card>
        <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
          <div><label className="label" htmlFor="name">Display name</label><input id="name" name="name" className="input" defaultValue={profile.displayName} required /></div>
          <div><label className="label">Email</label><input className="input" value={user?.email ?? ""} disabled /></div>
          <div><label className="label" htmlFor="language">Explanation language</label><select id="language" name="language" className="input" defaultValue={profile.language}><option value="en">English</option><option value="ta">Tamil</option></select></div>
          <div><label className="label" htmlFor="target">Daily study target (minutes)</label><input id="target" name="target" type="number" min={10} max={960} className="input" defaultValue={profile.dailyTargetMin} /></div>
          <div><label className="label" htmlFor="mastery">Mastery threshold (%)</label><input id="mastery" name="mastery" type="number" min={50} max={100} className="input" defaultValue={profile.masteryPct} /></div>
          <div><label className="label" htmlFor="share">Cumulative test: previous-topic share (%)</label><input id="share" name="share" type="number" min={0} max={90} className="input" defaultValue={profile.previousShare} /></div>
          <div className="flex items-center gap-3 md:col-span-2"><button className="btn btn-primary">Save settings</button>{msg && <span className="text-sm text-good">{msg}</span>}{err && <span role="alert" className="text-sm text-bad">{err}</span>}</div>
        </form>
      </Card>
      <Card className="space-y-3">
        <h2 className="font-semibold">AI Assistant key (Google Gemini)</h2>
        <p className="text-sm text-muted">Paste a free key from aistudio.google.com. It is stored only in this browser (not in NOVA’s database or GitHub), so enter it again on each device. Free limits apply, and Google may use free-tier content to improve its products, so do not send private material.</p>
        <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="aikey">API key {hasKey && <span className="text-good">(saved on this device)</span>}</label><input id="aikey" type="password" autoComplete="off" className="input" value={key} placeholder={hasKey ? "•••••••• (type to replace)" : "Paste key"} onChange={(e) => setKey(e.target.value)} /></div>
          <div><label className="label" htmlFor="aimodel">Model name</label><input id="aimodel" className="input" value={model} onChange={(e) => setModel(e.target.value)} /></div></div>
        <div className="flex flex-wrap items-center gap-2"><button className="btn btn-primary" onClick={() => { if (key.trim()) setAiKey(key); setAiModel(model.trim() || DEFAULT_MODEL); setKey(""); setAiMsg("Saved on this device."); }}>Save AI settings</button>
          {hasKey && <button className="btn btn-danger" onClick={() => { setAiKey(""); setAiMsg("Key removed from this device."); }}>Remove key</button>}{aiMsg && <span role="status" className="text-sm text-good">{aiMsg}</span>}</div>
      </Card>
      <Card className="space-y-3">
        <h2 className="font-semibold">Your data</h2>
        <p className="text-sm text-muted">Your examinations and learning records are private to your account.</p>
        <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => exportAll().catch((x) => setErr(x.message))}>Export my data (JSON)</button><button className="btn btn-danger" onClick={remove}>Delete account</button></div>
      </Card>
    </div>
  );
}
