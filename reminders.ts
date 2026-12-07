// Decides which notifications are due right now. Ids are deterministic, so the same alert is never created twice.
import { dayKey, daysUntil, type Exam } from "./model.ts";
import type { Task } from "./planner.ts";

export type Repeat = "none" | "daily" | "weekly";
export type Reminder = { id: string; title: string; date: string; time: string; repeat: Repeat; enabled: boolean; examId?: string };
export type NotifyPrefs = { browser: boolean; dailySummary: boolean; dailyTime: string; examAlerts: boolean };
export const defaultNotify: NotifyPrefs = { browser: false, dailySummary: true, dailyTime: "08:00", examAlerts: true };
export type Due = { id: string; title: string; body: string };

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export function reminderFiresOn(r: Reminder, day: string): boolean {
  if (!r.enabled) return false;
  if (r.repeat === "none") return r.date === day;
  if (day < r.date) return false;
  if (r.repeat === "daily") return true;
  const dow = (s: string) => new Date(s + "T00:00:00").getDay(); return dow(day) === dow(r.date);
}

export function dueNow(now: Date, reminders: Reminder[], tasks: Task[], exams: Exam[], prefs: NotifyPrefs): Due[] {
  const day = dayKey(now), time = hhmm(now), out: Due[] = [];
  for (const r of reminders) if (reminderFiresOn(r, day) && time >= r.time) out.push({ id: `rem-${r.id}-${day}`, title: r.title, body: `Reminder for ${r.time}` });
  if (prefs.dailySummary && time >= prefs.dailyTime) {
    const open = tasks.filter((t) => t.status !== "done"), today = open.filter((t) => t.date === day), overdue = open.filter((t) => t.date < day);
    const rev = today.filter((t) => t.kind === "revision").length, mock = today.filter((t) => t.kind === "mock").length;
    if (today.length || overdue.length) out.push({ id: `daily-${day}`, title: "Today's study plan",
      body: `${today.length} task${today.length === 1 ? "" : "s"} today (${rev} revision, ${mock} mock test)${overdue.length ? `, ${overdue.length} overdue` : ""}.` });
  }
  if (prefs.examAlerts) for (const e of exams) {
    if (e.status !== "active") continue; const d = daysUntil(e.examDate, now);
    if (d !== null && [7, 3, 1, 0].includes(d)) out.push({ id: `exam-${e.id}-${d}`, title: d === 0 ? `${e.name} is today` : `${e.name} in ${d} day${d === 1 ? "" : "s"}`, body: "Check your plan and revise key topics." });
  }
  return out;
}
