import { useEffect, useRef } from "react";
import { useApp } from "../store.tsx";
import { createNotification } from "../lib/actions.ts";
import { defaultNotify, dueNow } from "../lib/reminders.ts";

/** Checks every 30 s while NOVA is open. Each alert has a fixed id, so it is created once per day even across reloads and devices. */
export default function ReminderEngine() {
  const { profile, reminders, tasks, exams, notes } = useApp();
  const ref = useRef({ profile, reminders, tasks, exams, notes }); ref.current = { profile, reminders, tasks, exams, notes };
  const tickRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    const seen = new Set<string>(JSON.parse(localStorage.getItem("nova_fired") ?? "[]"));
    const tick = async () => {
      const c = ref.current; if (!c.profile) return; const prefs = { ...defaultNotify, ...c.profile.notify };
      for (const d of dueNow(new Date(), c.reminders, c.tasks, c.exams, prefs)) {
        if (seen.has(d.id) || c.notes.some((n) => n.id === d.id)) { seen.add(d.id); continue; }
        seen.add(d.id);
        try { await createNotification(d.id, d.title, d.body); } catch { seen.delete(d.id); continue; }
        if (prefs.browser && typeof Notification !== "undefined" && Notification.permission === "granted") { try { new Notification(d.title, { body: d.body, icon: "/icon-192.png" }); } catch { /* some browsers need a service worker */ } }
      }
      localStorage.setItem("nova_fired", JSON.stringify([...seen].slice(-300)));
    };
    tickRef.current = tick;
    const t = setInterval(tick, 30000); const first = setTimeout(tick, 2000); return () => { clearInterval(t); clearTimeout(first); };
  }, []);
  // Run again shortly after reminders, tasks or notification settings change, so a new reminder is not delayed by the 30 s timer.
  useEffect(() => { const t = setTimeout(() => tickRef.current(), 1000); return () => clearTimeout(t); }, [reminders, tasks, profile?.notify, exams]);
  return null;
}
