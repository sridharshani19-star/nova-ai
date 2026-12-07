// Pure data model and helpers (no Firebase imports) so they can be unit-tested.
export type Priority = "highest" | "high" | "medium" | "low";
export type TopicStatus = "not_started" | "learning" | "practising" | "mastered";
export type Topic = { id: string; name: string; priority: Priority; locked: boolean; status: TopicStatus; mastery: number; answered?: number };
export type Chapter = { id: string; name: string; priority: Priority; locked: boolean; topics: Topic[] };
export type Subject = { id: string; name: string; chapters: Chapter[] };
export type Exam = {
  id: string; name: string; examDate: string | null; targetScore: number | null;
  status: "active" | "archived"; createdAt: number; subjects: Subject[];
};

export const PRIORITIES: Priority[] = ["highest", "high", "medium", "low"];
export const uid = () => crypto.randomUUID();

export const newTopic = (name: string): Topic => ({ id: uid(), name: name.trim(), priority: "medium", locked: false, status: "not_started", mastery: 0 });
export const newChapter = (name: string): Chapter => ({ id: uid(), name: name.trim(), priority: "medium", locked: false, topics: [] });
export const newSubject = (name: string): Subject => ({ id: uid(), name: name.trim(), chapters: [] });

/** Deep copy with fresh ids; progress (status, mastery) is reset so a duplicate starts clean. */
export function duplicateSubjects(subjects: Subject[]): Subject[] {
  return subjects.map((s) => ({
    ...s, id: uid(),
    chapters: s.chapters.map((c) => ({
      ...c, id: uid(),
      topics: c.topics.map((t) => ({ ...t, id: uid(), status: "not_started" as const, mastery: 0 })),
    })),
  }));
}

export function moveItem<T extends { id: string }>(items: T[], id: string, dir: "up" | "down"): T[] {
  const i = items.findIndex((x) => x.id === id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= items.length) return items;
  const copy = items.slice();
  [copy[i], copy[j]] = [copy[j], copy[i]];
  return copy;
}

export const countTopics = (subjects: Subject[]) => subjects.reduce((a, s) => a + s.chapters.reduce((b, c) => b + c.topics.length, 0), 0);

export function statusCounts(subjects: Subject[]): Record<TopicStatus, number> {
  const out: Record<TopicStatus, number> = { not_started: 0, learning: 0, practising: 0, mastered: 0 };
  for (const s of subjects) for (const c of s.chapters) for (const t of c.topics) out[t.status]++;
  return out;
}

const RANK: Record<Priority, number> = { highest: 0, high: 1, medium: 2, low: 3 };
/** First not-yet-mastered topic ordered by priority, then by syllabus position. */
export function nextTopic(subjects: Subject[]): { topic: Topic; subject: string; chapter: string } | null {
  let best: { topic: Topic; subject: string; chapter: string } | null = null;
  for (const s of subjects) for (const c of s.chapters) for (const t of c.topics) {
    if (t.status === "mastered") continue;
    if (!best || RANK[t.priority] < RANK[best.topic.priority]) best = { topic: t, subject: s.name, chapter: c.name };
  }
  return best;
}

export function daysUntil(date: string | null, now = new Date()): number | null {
  if (!date) return null;
  const [y, m, d] = date.split("-").map(Number);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / 86400_000);
}

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Consecutive study days ending today (or yesterday if nothing logged yet today). */
export function streak(studyDays: Set<string>, now = new Date()): number {
  let cur = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!studyDays.has(dayKey(cur))) cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() - 1);
  let n = 0;
  while (studyDays.has(dayKey(cur))) { n++; cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() - 1); }
  return n;
}

export function searchExams(exams: Exam[], term: string) {
  const t = term.trim().toLowerCase();
  if (t.length < 2) return [];
  const hits: { type: string; label: string; examId: string }[] = [];
  for (const e of exams) {
    if (e.name.toLowerCase().includes(t)) hits.push({ type: "exam", label: e.name, examId: e.id });
    for (const s of e.subjects) {
      if (s.name.toLowerCase().includes(t)) hits.push({ type: "subject", label: s.name, examId: e.id });
      for (const c of s.chapters) {
        if (c.name.toLowerCase().includes(t)) hits.push({ type: "chapter", label: c.name, examId: e.id });
        for (const tp of c.topics) if (tp.name.toLowerCase().includes(t)) hits.push({ type: "topic", label: tp.name, examId: e.id });
      }
    }
  }
  return hits.slice(0, 12);
}

/** Move item `fromId` to the position currently held by `toId` (drag and drop). */
export function reorderTo<T extends { id: string }>(items: T[], fromId: string, toId: string): T[] {
  const from = items.findIndex((x) => x.id === fromId), to = items.findIndex((x) => x.id === toId);
  if (from < 0 || to < 0 || from === to) return items;
  const out = [...items]; const [m] = out.splice(from, 1); out.splice(to, 0, m); return out;
}
