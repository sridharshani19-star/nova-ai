// Deterministic study-plan generator (no AI). Pure functions, unit-tested.
import { dayKey, type Exam, type Priority } from "./model.ts";

export type TaskKind = "learn" | "revision" | "mock" | "custom";
export type TaskStatus = "pending" | "done" | "missed";
export type Task = {
  id: string; examId: string; date: string; kind: TaskKind; title: string; minutes: number;
  topicId?: string; stage?: number; status: TaskStatus; doneDate?: string;
};
export type NewTask = Omit<Task, "id">;

export type PlanSettings = {
  weekdayMinutes: number[];   // index 0 = Sunday … 6 = Saturday; 0 = rest day
  minutesPerTopic: number;    // time to learn one topic
  revisionMinutes: number;    // time per spaced revision
  mockEvery: number;          // one mixed mock after this many study days (0 = never)
  mockMinutes: number;
  bufferDays: number;         // final days before the exam used only for revision/mocks
};

export const REVISION_OFFSETS = [3, 6, 13, 29]; // day 4, 7, 14, 30 counting the learning day as day 1
export const defaultSettings = (dailyMin: number): PlanSettings => ({
  weekdayMinutes: [dailyMin, dailyMin, dailyMin, dailyMin, dailyMin, dailyMin, dailyMin],
  minutesPerTopic: 45, revisionMinutes: 15, mockEvery: 5, mockMinutes: 60, bufferDays: 3,
});

const RANK: Record<Priority, number> = { highest: 0, high: 1, medium: 2, low: 3 };
export const parseDay = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parseDay(s); d.setDate(d.getDate() + n); return dayKey(d); };

export type PlanResult = {
  tasks: NewTask[]; unscheduled: string[];
  stats: { days: number; topics: number; scheduled: number; learnMinutes: number; revisionMinutes: number; mocks: number; extraHoursNeeded: number };
  error?: string;
};

/** Topics ordered by priority then syllabus position, skipping mastered ones. */
export function orderedTopics(exam: Exam) {
  const out: { id: string; name: string; priority: Priority; order: number }[] = [];
  let order = 0;
  for (const s of exam.subjects) for (const c of s.chapters) for (const t of c.topics) {
    if (t.status !== "mastered") out.push({ id: t.id, name: t.name, priority: t.priority, order: order++ });
  }
  return out.sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.order - b.order);
}

/**
 * Builds tasks from `today` until the day before the exam.
 * `existing` must be the exam's tasks AFTER the caller has removed future pending tasks and marked
 * overdue pending ones "missed". Completed work is never touched: learned topics are not scheduled
 * again and finished revision stages are not repeated.
 */
export function buildPlan(exam: Exam, s: PlanSettings, existing: Task[], today: string): PlanResult {
  const empty: PlanResult["stats"] = { days: 0, topics: 0, scheduled: 0, learnMinutes: 0, revisionMinutes: 0, mocks: 0, extraHoursNeeded: 0 };
  if (!exam.examDate) return { tasks: [], unscheduled: [], stats: empty, error: "Set the examination date first." };
  const end = addDays(exam.examDate, -1);
  if (end < today) return { tasks: [], unscheduled: [], stats: empty, error: "The examination date has already passed or is today." };
  if (s.weekdayMinutes.every((m) => m <= 0)) return { tasks: [], unscheduled: [], stats: empty, error: "Set study time for at least one weekday." };

  const learned = new Map<string, string>(); // topicId -> date learned
  const doneStages = new Set<string>();
  let mockCount = 0;
  for (const t of existing) {
    if (t.kind === "mock") mockCount++;
    if (t.status !== "done" || !t.topicId) continue;
    if (t.kind === "learn") learned.set(t.topicId, t.doneDate ?? t.date);
    if (t.kind === "revision" && t.stage !== undefined) doneStages.add(`${t.topicId}:${t.stage}`);
  }
  const titleOf = new Map<string, string>();
  for (const sub of exam.subjects) for (const c of sub.chapters) for (const t of c.topics) titleOf.set(t.id, t.name);

  type Rev = { due: string; topicId: string; stage: number };
  const revQueue: Rev[] = [];
  for (const [topicId, date] of learned) REVISION_OFFSETS.forEach((off, stage) => {
    if (doneStages.has(`${topicId}:${stage}`) || !titleOf.has(topicId)) return;
    const due = addDays(date, off);
    revQueue.push({ due: due < today ? today : due, topicId, stage });
  });

  const queue = orderedTopics(exam).filter((t) => !learned.has(t.id));
  const lastLearnDay = addDays(end, -Math.max(0, s.bufferDays));
  const tasks: NewTask[] = [];
  let studyDaysSinceMock = 0, days = 0, learnMin = 0, revMin = 0, mocks = 0, scheduled = 0;
  const mk = (date: string, kind: TaskKind, title: string, minutes: number, extra: Partial<NewTask> = {}): NewTask =>
    ({ examId: exam.id, date, kind, title, minutes, status: "pending", ...extra });

  for (let day = today; day <= end; day = addDays(day, 1)) {
    days++;
    let cap = s.weekdayMinutes[parseDay(day).getDay()];
    if (cap <= 0) continue;
    // 1) spaced revisions that are due
    revQueue.sort((a, b) => a.due.localeCompare(b.due));
    for (let i = 0; i < revQueue.length && cap >= s.revisionMinutes;) {
      const r = revQueue[i];
      if (r.due > day) { i++; continue; }
      tasks.push(mk(day, "revision", `Revise: ${titleOf.get(r.topicId)} (revision ${r.stage + 1}/4)`, s.revisionMinutes, { topicId: r.topicId, stage: r.stage }));
      cap -= s.revisionMinutes; revMin += s.revisionMinutes; revQueue.splice(i, 1);
    }
    // 2) mixed mock after every N study days
    if (s.mockEvery > 0 && studyDaysSinceMock >= s.mockEvery && cap >= s.mockMinutes) {
      mockCount++; mocks++;
      tasks.push(mk(day, "mock", `Mixed mock test #${mockCount}`, s.mockMinutes)); cap -= s.mockMinutes; studyDaysSinceMock = 0;
    }
    // 3) new topics (not in the buffer period)
    let learnedToday = false;
    while (day <= lastLearnDay && queue.length && cap >= s.minutesPerTopic) {
      const t = queue.shift()!;
      tasks.push(mk(day, "learn", `Learn: ${t.name}`, s.minutesPerTopic, { topicId: t.id }));
      cap -= s.minutesPerTopic; learnMin += s.minutesPerTopic; scheduled++; learnedToday = true;
      REVISION_OFFSETS.forEach((off, stage) => { const due = addDays(day, off); if (due <= end) revQueue.push({ due, topicId: t.id, stage }); });
    }
    if (learnedToday) studyDaysSinceMock++;
  }
  return {
    tasks, unscheduled: queue.map((t) => t.name),
    stats: { days, topics: scheduled + queue.length, scheduled, learnMinutes: learnMin, revisionMinutes: revMin, mocks,
      extraHoursNeeded: Math.round(((queue.length * s.minutesPerTopic) / 60) * 10) / 10 },
  };
}
