// Habit, analytics and readiness calculations from real records only. Pure and unit-tested.
import { dayKey, type Exam } from "./model.ts";
import type { Attempt } from "./quiz.ts";
import type { Task } from "./planner.ts";
import { addDays, parseDay } from "./planner.ts";

type Session = { startedAt: number; seconds: number };
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : null);

export function longestStreak(days: Set<string>): number {
  const sorted = [...days].sort(); let best = 0, run = 0, prev = "";
  for (const d of sorted) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}
export function hoursByDay(sessions: Session[]): Map<string, number> {
  const m = new Map<string, number>(); for (const s of sessions) { const k = dayKey(new Date(s.startedAt)); m.set(k, (m.get(k) ?? 0) + s.seconds / 3600); } return m;
}
export function hoursSeries(sessions: Session[], mode: "week" | "month" | "year", today: string): { label: string; hours: number }[] {
  const by = hoursByDay(sessions), r = (n: number) => Math.round(n * 10) / 10;
  if (mode === "year") {
    const t = parseDay(today);
    return Array.from({ length: 12 }, (_, i) => { const d = new Date(t.getFullYear(), t.getMonth() - 11 + i, 1); const pre = dayKey(d).slice(0, 7);
      let h = 0; for (const [k, v] of by) if (k.startsWith(pre)) h += v; return { label: d.toLocaleString("en", { month: "short" }), hours: r(h) }; });
  }
  const n = mode === "week" ? 7 : 30;
  return Array.from({ length: n }, (_, i) => { const k = addDays(today, i - (n - 1)); return { label: mode === "week" ? parseDay(k).toLocaleString("en", { weekday: "short" }) : k.slice(8), hours: r(by.get(k) ?? 0) }; });
}
export function habitStats(sessions: Session[], tasks: Task[], attempts: Attempt[], today: string) {
  const by = hoursByDay(sessions), days = new Set([...by.keys()].filter((k) => (by.get(k) ?? 0) > 0));
  let streak = 0; for (let d = days.has(today) ? today : addDays(today, -1); days.has(d); d = addDays(d, -1)) streak++;
  const last30 = Array.from({ length: 30 }, (_, i) => addDays(today, -i)).filter((d) => days.has(d)).length;
  const revDue = tasks.filter((t) => t.kind === "revision" && t.date <= today), revDone = revDue.filter((t) => t.status === "done").length;
  return { days, streak, longest: longestStreak(days), consistency30: Math.round((last30 / 30) * 100), tasksDone: tasks.filter((t) => t.status === "done").length,
    revisionRate: pct(revDone, revDue.length), revisionDone: revDone, revisionDue: revDue.length, mocks: attempts.filter((a) => a.kind === "mock").length, totalHours: [...by.values()].reduce((a, b) => a + b, 0) };
}

export function groupAccuracy(attempts: Attempt[], by: "subject" | "chapter" | "topic") {
  const m = new Map<string, { correct: number; total: number }>();
  for (const a of attempts) for (const x of a.answers) {
    const key = by === "subject" ? x.subjectName : by === "chapter" ? `${x.subjectName} › ${x.chapterName}` : `${x.chapterName} › ${x.topicName}`;
    if (!x.topicName && by === "topic") continue; if (!x.subjectName && by === "subject") continue;
    const g = m.get(key) ?? { correct: 0, total: 0 }; g.total++; if (x.correct) g.correct++; m.set(key, g);
  }
  return [...m].map(([name, g]) => ({ name, ...g, pct: Math.round((g.correct / g.total) * 100) })).sort((a, b) => a.pct - b.pct);
}
export const weakAreas = (attempts: Attempt[], minAnswered = 5, below = 50) => groupAccuracy(attempts, "topic").filter((g) => g.total >= minAnswered && g.pct < below);

export function scoreSummary(attempts: Attempt[]) {
  const pcts = attempts.filter((a) => a.maxScore > 0).sort((a, b) => a.startedAt - b.startedAt).map((a) => ({ at: a.startedAt, kind: a.kind, title: a.title, pct: Math.round(Math.max(0, a.score / a.maxScore) * 100) }));
  const mocks = pcts.filter((p) => p.kind === "mock");
  const secs = attempts.reduce((a, x) => a + x.seconds, 0), qs = attempts.reduce((a, x) => a + x.total, 0);
  return { count: pcts.length, avg: pcts.length ? Math.round(pcts.reduce((a, b) => a + b.pct, 0) / pcts.length) : null, best: pcts.length ? Math.max(...pcts.map((p) => p.pct)) : null,
    mocks, mockChange: mocks.length >= 2 ? mocks[mocks.length - 1].pct - mocks[0].pct : null, secPerQuestion: qs ? Math.round(secs / qs) : null };
}

/** Readiness = weighted mix of the parts that actually have data. Returns null when there is none. */
export function readiness(exam: Exam | null, attempts: Attempt[], tasks: Task[], today: string) {
  const parts: { name: string; weight: number; value: number }[] = [];
  const topics = exam?.subjects.flatMap((s) => s.chapters.flatMap((c) => c.topics)) ?? [];
  if (topics.length) parts.push({ name: "Topic mastery (all topics)", weight: 50, value: Math.round(topics.reduce((a, t) => a + (t.status === "mastered" ? Math.max(t.mastery, 80) : t.mastery), 0) / topics.length) });
  const recent = attempts.filter((a) => a.maxScore > 0).sort((a, b) => b.startedAt - a.startedAt).slice(0, 5);
  if (recent.length) parts.push({ name: "Recent test scores (last 5)", weight: 30, value: Math.round(recent.reduce((a, x) => a + Math.max(0, x.score / x.maxScore) * 100, 0) / recent.length) });
  const mine = tasks.filter((t) => t.status === "done" || t.date < today), done = mine.filter((t) => t.status === "done").length;
  if (mine.length) parts.push({ name: "Plan completion (due tasks done)", weight: 20, value: Math.round((done / mine.length) * 100) });
  const w = parts.reduce((a, p) => a + p.weight, 0);
  return { pct: w ? Math.round(parts.reduce((a, p) => a + p.value * p.weight, 0) / w) : null, parts };
}

/** Today: share of planned tasks done; if nothing is planned, minutes studied vs your daily target. */
export function productivity(todays: Task[], todaySeconds: number, targetMin: number): { pct: number; basis: string } | null {
  if (todays.length) return { pct: Math.round((todays.filter((t) => t.status === "done").length / todays.length) * 100), basis: "planned tasks completed today" };
  if (todaySeconds > 0) return { pct: Math.min(100, Math.round((todaySeconds / 60 / targetMin) * 100)), basis: "of your daily study target" };
  return null;
}
