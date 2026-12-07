import { useState } from "react";
import { Bell, Trash2 } from "lucide-react";
import { Card, Empty } from "../components/ui.tsx";
import { useApp } from "../store.tsx";
import { deleteReminder, saveReminder, setReminderEnabled, updateSettings } from "../lib/actions.ts";
import { dayKey } from "../lib/model.ts";
import { defaultNotify, type Repeat } from "../lib/reminders.ts";

export default function Reminders() {
  const { profile, reminders, activeExam } = useApp();
  const [f, setF] = useState({ title: "", date: dayKey(new Date()), time: "18:00", repeat: "none" as Repeat }); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const prefs = { ...defaultNotify, ...profile?.notify };
  const savePrefs = (p: Partial<typeof prefs>) => updateSettings({ notify: { ...prefs, ...p } }).catch((e) => setErr(e.message));
  const perm = typeof Notification === "undefined" ? "unsupported" : Notification.permission;
  const enableBrowser = async (on: boolean) => {
    setErr(""); if (!on) return savePrefs({ browser: false });
    if (typeof Notification === "undefined") return setErr("This browser does not support notifications.");
    const p = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (p !== "granted") return setErr("Notifications are blocked. Allow them in your browser's site settings, then try again.");
    savePrefs({ browser: true });
  };
  return (
    <div className="space-y-5">
      <div><h1 className="flex items-center gap-2 text-2xl font-bold"><Bell className="text-cyan" /> Smart Reminders</h1><p className="text-sm text-muted">Create reminders, and choose which automatic alerts you want. Alerts appear in the bell menu, and as browser notifications if you allow them.</p></div>
      <Card className="space-y-3"><h2 className="font-semibold">New reminder</h2>
        <form className="grid gap-3 md:grid-cols-5" onSubmit={async (e) => { e.preventDefault(); setErr(""); setMsg(""); if (!f.title.trim()) return setErr("Enter what to be reminded about.");
          try { await saveReminder({ title: f.title.trim().slice(0, 120), date: f.date, time: f.time, repeat: f.repeat, enabled: true, ...(activeExam && { examId: activeExam.id }) }); setF({ ...f, title: "" }); setMsg("Reminder saved."); } catch (x) { setErr((x as Error).message); } }}>
          <div className="md:col-span-2"><label className="label" htmlFor="rt">Reminder</label><input id="rt" className="input" maxLength={120} value={f.title} placeholder="e.g. Solve one mock paper" onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div><label className="label" htmlFor="rd">Date</label><input id="rd" type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required /></div>
          <div><label className="label" htmlFor="rh">Time</label><input id="rh" type="time" className="input" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} required /></div>
          <div><label className="label" htmlFor="rr">Repeat</label><select id="rr" className="input" value={f.repeat} onChange={(e) => setF({ ...f, repeat: e.target.value as Repeat })}><option value="none">Once</option><option value="daily">Every day</option><option value="weekly">Every week</option></select></div>
          <div className="md:col-span-5"><button className="btn btn-primary">Save reminder</button></div></form>
        {err && <p role="alert" className="text-sm text-bad">{err}</p>}{msg && <p role="status" className="text-sm text-good">{msg}</p>}
      </Card>
      <Card><h2 className="mb-3 font-semibold">Your reminders</h2>
        {reminders.length === 0 ? <Empty title="No reminders yet">Create one above. One-time reminders also show on the calendar.</Empty> : <ul className="space-y-2">{[...reminders].sort((a, b) => a.date.localeCompare(b.date)).map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-2.5 text-sm"><div className="min-w-0 flex-1"><div className={r.enabled ? "font-medium" : "text-muted line-through"}>{r.title}</div><div className="text-xs text-muted">{r.repeat === "none" ? r.date : `from ${r.date}, ${r.repeat === "daily" ? "every day" : "every week"}`} at {r.time}</div></div>
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={r.enabled} onChange={(e) => setReminderEnabled(r.id, e.target.checked)} /> On</label>
            <button className="btn btn-danger !p-1.5" aria-label={`Delete ${r.title}`} onClick={() => deleteReminder(r.id)}><Trash2 size={13} /></button></li>))}</ul>}
      </Card>
      <Card className="space-y-3"><h2 className="font-semibold">Automatic alerts</h2>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={prefs.dailySummary} onChange={(e) => savePrefs({ dailySummary: e.target.checked })} /> Daily summary of today's tasks, revisions, mock tests and overdue work, at</label>
        <input type="time" aria-label="Daily summary time" className="input !w-auto" value={prefs.dailyTime} onChange={(e) => e.target.value && savePrefs({ dailyTime: e.target.value })} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={prefs.examAlerts} onChange={(e) => savePrefs({ examAlerts: e.target.checked })} /> Examination alerts 7, 3 and 1 day before, and on the day</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={prefs.browser} onChange={(e) => enableBrowser(e.target.checked)} /> Also show browser notifications {perm === "denied" && <span className="text-warn">(blocked in this browser)</span>}{perm === "unsupported" && <span className="text-warn">(not supported here)</span>}</label>
        <p className="text-xs text-muted">Honest limit: alerts are created while NOVA is open (in a tab or the installed app). When the app is fully closed nothing can fire, because true background push needs a paid server service that is not set up. Open NOVA and any missed alert appears within about 30 seconds.</p>
      </Card>
    </div>
  );
}
