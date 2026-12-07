// Question bank, scoring and mastery logic. Pure and unit-tested.
import type { Topic } from "./model.ts";

export type Difficulty = "beginner" | "intermediate" | "advanced";
export const DIFFICULTIES: Difficulty[] = ["beginner", "intermediate", "advanced"];
/** "own" = typed or pasted by you; "previous-year" = you marked it as taken from an official past paper (NOVA cannot verify this). */
export type QSource = "own" | "previous-year" | "ai";
export type Question = {
  id: string; examId: string; subjectId?: string; chapterId?: string; topicId?: string;
  subjectName: string; chapterName: string; topicName: string;
  text: string; options: string[]; answer: number; explanation: string; difficulty: Difficulty; source: QSource; sourceNote?: string; createdAt: number;
};
export type AnswerRec = { qid: string; chosen: number | null; correct: boolean; marked?: boolean; subjectName: string; chapterName: string; topicId?: string; topicName: string };
export type Attempt = {
  id: string; examId: string; kind: "practice" | "mock"; title: string; startedAt: number; seconds: number;
  total: number; correct: number; wrong: number; skipped: number; score: number; maxScore: number; marksPerQ: number; negative: number; answers: AnswerRec[];
};

/**
 * Parses pasted questions. Blocks are separated by a blank line:
 *   Q: question text
 *   A) option   B) option ...   (A. also works)
 *   Answer: B
 *   Explanation: optional text
 */
export function parseQuestions(text: string): { items: Pick<Question, "text" | "options" | "answer" | "explanation">[]; errors: string[] } {
  const items: { text: string; options: string[]; answer: number; explanation: string }[] = []; const errors: string[] = [];
  const blocks = text.replace(/\r/g, "").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  blocks.forEach((block, bi) => {
    const label = `Question ${bi + 1}`;
    let q = "", exp = "", ans = ""; const opts: string[] = []; let mode: "q" | "o" | "e" = "q";
    for (const raw of block.split("\n")) {
      const line = raw.trim(); let m: RegExpMatchArray | null;
      if ((m = line.match(/^Q\s*\d*\s*[:.)]\s*(.*)$/i)) && mode === "q" && !q) q = m[1];
      else if ((m = line.match(/^([A-F])\s*[).:]\s*(.+)$/i)) && mode !== "e") { mode = "o"; opts.push(m[2].trim()); }
      else if ((m = line.match(/^(?:answer|ans|correct)\s*[:=-]\s*\(?([A-F])\)?/i))) ans = m[1].toUpperCase();
      else if ((m = line.match(/^(?:explanation|solution|exp)\s*[:=-]\s*(.*)$/i))) { mode = "e"; exp = m[1]; }
      else if (mode === "q") q += (q ? " " : "") + line; else if (mode === "e") exp += " " + line;
    }
    if (!q.trim()) return void errors.push(`${label}: no question text (start with "Q:")`);
    if (opts.length < 2 || opts.length > 6) return void errors.push(`${label}: needs 2 to 6 options (A) B) C) D))`);
    if (!ans) return void errors.push(`${label}: missing "Answer: B" line`);
    const idx = ans.charCodeAt(0) - 65;
    if (idx >= opts.length) return void errors.push(`${label}: answer ${ans} has no matching option`);
    items.push({ text: q.trim().slice(0, 1000), options: opts.map((o) => o.slice(0, 300)), answer: idx, explanation: exp.trim().slice(0, 1500) });
  });
  return { items, errors };
}

export function scoreAttempt(qs: Question[], chosen: (number | null)[], marked: boolean[], marksPerQ: number, negative: number) {
  const answers: AnswerRec[] = qs.map((q, i) => ({ qid: q.id, chosen: chosen[i] ?? null, correct: chosen[i] === q.answer, marked: marked[i] || undefined,
    subjectName: q.subjectName, chapterName: q.chapterName, topicId: q.topicId, topicName: q.topicName }));
  const correct = answers.filter((a) => a.correct).length, skipped = answers.filter((a) => a.chosen === null).length, wrong = answers.length - correct - skipped;
  const score = Math.round((correct * marksPerQ - wrong * negative) * 100) / 100;
  return { answers, total: qs.length, correct, wrong, skipped, score, maxScore: qs.length * marksPerQ };
}

/** Blends this attempt into the topic's running accuracy; mastered needs >= 5 answered questions in total. */
export function updateTopicMastery(t: Topic, correct: number, total: number, threshold: number): Topic {
  if (total <= 0) return t;
  const acc = (correct / total) * 100, prev = t.answered ?? 0, answered = prev + total;
  const mastery = Math.round(prev > 0 && t.mastery > 0 ? 0.5 * t.mastery + 0.5 * acc : acc);
  let status = t.status;
  if (answered >= 5 && mastery >= threshold) status = "mastered";
  else if (status === "mastered" || status === "not_started" || status === "learning") status = "practising";
  return { ...t, answered, mastery, status };
}

export function pickQuestions(bank: Question[], count: number, rng: () => number = Math.random): Question[] {
  const a = [...bank];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, count);
}

export type MockSet = { id: string; examId: string; name: string; scope: "full" | "subject" | "chapter" | "topic"; scopeName: string; questionIds: string[];
  minutes: number; marksPerQ: number; negative: number; source: "all" | "previous-year"; createdAt: number };

export type Scope = { subjectId?: string; chapterId?: string; topicId?: string };
export function filterBank(bank: Question[], examId: string, sc: Scope, difficulty: Difficulty | "all" = "all", source: "all" | QSource = "all"): Question[] {
  return bank.filter((q) => q.examId === examId && (!sc.subjectId || q.subjectId === sc.subjectId) && (!sc.chapterId || q.chapterId === sc.chapterId) && (!sc.topicId || q.topicId === sc.topicId)
    && (difficulty === "all" || q.difficulty === difficulty) && (source === "all" || q.source === source));
}
