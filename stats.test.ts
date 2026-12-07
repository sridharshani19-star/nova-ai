import test from "node:test";
import assert from "node:assert/strict";
import { parseQuestions, scoreAttempt, updateTopicMastery, pickQuestions, type Question } from "../src/lib/quiz.ts";
import { habitStats, hoursSeries, longestStreak, groupAccuracy, weakAreas, scoreSummary, readiness, productivity } from "../src/lib/stats.ts";
import { dueNow, reminderFiresOn, defaultNotify } from "../src/lib/reminders.ts";
import { newTopic, reorderTo } from "../src/lib/model.ts";
import type { Attempt } from "../src/lib/quiz.ts";
import type { Task } from "../src/lib/planner.ts";

const SAMPLE = `Q: What is 20% of 50?
A) 5
B) 10
C) 15
D) 20
Answer: B
Explanation: 20/100 x 50 = 10

Q: Bad one
A) x
B) y

Q2. Capital of India?
A. Delhi
B. Mumbai
Answer: A`;
test("parses valid questions and reports bad ones", () => {
  const r = parseQuestions(SAMPLE);
  assert.equal(r.items.length, 2); assert.equal(r.items[0].answer, 1); assert.equal(r.items[0].explanation, "20/100 x 50 = 10"); assert.equal(r.items[1].options[0], "Delhi");
  assert.equal(r.errors.length, 1); assert.match(r.errors[0], /Question 2/);
});
const q = (id: string, ans: number, topic = "T"): Question => ({ id, examId: "e", subjectName: "Maths", chapterName: "C", topicName: topic, topicId: topic, text: "?", options: ["a", "b"], answer: ans, explanation: "", difficulty: "beginner", source: "own", createdAt: 0 });
test("scoring with negative marking", () => {
  const s = scoreAttempt([q("1", 0), q("2", 1), q("3", 0), q("4", 0)], [0, 0, null, 0], [false, true, false, false], 2, 0.5);
  assert.equal(s.correct, 2); assert.equal(s.wrong, 1); assert.equal(s.skipped, 1); assert.equal(s.score, 3.5); assert.equal(s.maxScore, 8); assert.equal(s.answers[1].marked, true);
});
test("mastery needs 5 answered and the threshold", () => {
  let t = newTopic("x"); t = updateTopicMastery(t, 3, 3, 80); assert.equal(t.status, "practising"); assert.equal(t.mastery, 100);
  t = updateTopicMastery(t, 2, 2, 80); assert.equal(t.answered, 5); assert.equal(t.status, "mastered");
  t = updateTopicMastery(t, 0, 5, 80); assert.equal(t.mastery, 50); assert.equal(t.status, "practising");
});
test("pickQuestions is deterministic with rng and never exceeds bank", () => {
  const bank = [q("1", 0), q("2", 0), q("3", 0)]; assert.equal(pickQuestions(bank, 10).length, 3); assert.equal(pickQuestions(bank, 2, () => 0).length, 2);
});
test("streaks and habit stats", () => {
  assert.equal(longestStreak(new Set(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-07"])), 3);
  const at = (d: string) => new Date(d + "T10:00:00").getTime();
  const sess = [{ startedAt: at("2026-11-07"), seconds: 3600 }, { startedAt: at("2026-11-08"), seconds: 1800 }];
  const tasks = [{ id: "a", examId: "e", date: "2026-11-07", kind: "revision", title: "r", minutes: 10, status: "done" }, { id: "b", examId: "e", date: "2026-11-08", kind: "revision", title: "r", minutes: 10, status: "pending" }] as Task[];
  const h = habitStats(sess, tasks, [], "2026-11-08"); assert.equal(h.streak, 2); assert.equal(h.revisionRate, 50); assert.equal(h.consistency30, 7);
  const w = hoursSeries(sess, "week", "2026-11-08"); assert.equal(w.length, 7); assert.equal(w[6].hours, 0.5); assert.equal(w[5].hours, 1);
  assert.equal(hoursSeries(sess, "year", "2026-11-08").at(-1)!.hours, 1.5);
});
const att = (id: string, kind: "practice" | "mock", score: number, max: number, at: number, ok: boolean[], topic = "T"): Attempt => ({ id, examId: "e", kind, title: id, startedAt: at, seconds: 60 * ok.length, total: ok.length, correct: ok.filter(Boolean).length, wrong: 0, skipped: 0, score, maxScore: max, marksPerQ: 1, negative: 0,
  answers: ok.map((c, i) => ({ qid: id + i, chosen: 0, correct: c, subjectName: "Maths", chapterName: "C", topicName: topic })) });
test("analytics from real attempts only", () => {
  const a = [att("m1", "mock", 4, 10, 1, [true, true, true, true, false, false, false, false, false, false]), att("m2", "mock", 8, 10, 2, Array(10).fill(true), "U")];
  const s = scoreSummary(a); assert.equal(s.avg, 60); assert.equal(s.best, 80); assert.equal(s.mockChange, 40); assert.equal(s.secPerQuestion, 60);
  assert.deepEqual(weakAreas(a).map((w) => w.name), ["C › T"]); assert.equal(groupAccuracy(a, "subject")[0].pct, 70);
  assert.equal(scoreSummary([]).avg, null);
});
test("readiness uses only available parts; null when no data", () => {
  assert.equal(readiness(null, [], [], "2026-11-08").pct, null);
  const r = readiness(null, [att("a", "practice", 5, 10, 1, [true])], [], "2026-11-08"); assert.equal(r.pct, 50); assert.equal(r.parts.length, 1);
  assert.equal(productivity([], 0, 120), null); assert.equal(productivity([], 3600, 120)!.pct, 50);
});
test("reminders fire once per rule and day; daily summary and exam alerts", () => {
  const now = new Date("2026-11-08T09:00:00");
  assert.ok(reminderFiresOn({ id: "1", title: "t", date: "2026-11-01", time: "08:00", repeat: "weekly", enabled: true }, "2026-11-08"));
  assert.ok(!reminderFiresOn({ id: "1", title: "t", date: "2026-11-01", time: "08:00", repeat: "weekly", enabled: true }, "2026-11-09"));
  assert.ok(!reminderFiresOn({ id: "1", title: "t", date: "2026-11-08", time: "08:00", repeat: "none", enabled: false }, "2026-11-08"));
  const tasks = [{ id: "a", examId: "e", date: "2026-11-08", kind: "mock", title: "m", minutes: 60, status: "pending" }, { id: "b", examId: "e", date: "2026-11-01", kind: "learn", title: "l", minutes: 45, status: "pending" }] as Task[];
  const exams = [{ id: "e", name: "NTPC", examDate: "2026-11-11", targetScore: null, status: "active" as const, createdAt: 0, subjects: [] }];
  const d = dueNow(now, [{ id: "r", title: "Solve paper", date: "2026-11-08", time: "08:30", repeat: "none", enabled: true }], tasks, exams, defaultNotify);
  assert.deepEqual(d.map((x) => x.id), ["rem-r-2026-11-08", "daily-2026-11-08", "exam-e-3"]); assert.match(d[1].body, /1 overdue/);
  assert.equal(dueNow(new Date("2026-11-08T07:00:00"), [], tasks, [], defaultNotify).length, 0);
});
test("drag reorder", () => {
  const l = [{ id: "a" }, { id: "b" }, { id: "c" }]; assert.deepEqual(reorderTo(l, "a", "c").map((x) => x.id), ["b", "c", "a"]); assert.equal(reorderTo(l, "x", "c"), l);
});
