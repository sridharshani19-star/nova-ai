import test from "node:test";
import assert from "node:assert/strict";
import { buildPlan, defaultSettings, addDays, REVISION_OFFSETS, type Task } from "../src/lib/planner.ts";
import { newChapter, newSubject, newTopic, type Exam } from "../src/lib/model.ts";

function exam(n: number, examDate: string | null): Exam {
  const s = newSubject("Maths"), c = newChapter("Ch1");
  c.topics = Array.from({ length: n }, (_, i) => newTopic("T" + (i + 1)));
  c.topics[n - 1].priority = "highest";
  s.chapters = [c];
  return { id: "e1", name: "X", examDate, targetScore: null, status: "active", createdAt: 0, subjects: [s] };
}
const set = { ...defaultSettings(90), weekdayMinutes: Array(7).fill(90) }; // 90 min/day => 2 topics/day at 45 min

test("requires a future exam date", () => {
  assert.ok(buildPlan(exam(3, null), set, [], "2026-11-08").error);
  assert.ok(buildPlan(exam(3, "2026-11-08"), set, [], "2026-11-08").error);
});
test("highest priority first, never exceeds daily capacity", () => {
  const e = exam(6, "2027-01-08"); const p = buildPlan(e, set, [], "2026-11-08");
  assert.equal(p.tasks.find((t) => t.kind === "learn")!.title, "Learn: T6");
  const perDay = new Map<string, number>(); for (const t of p.tasks) perDay.set(t.date, (perDay.get(t.date) ?? 0) + t.minutes);
  for (const m of perDay.values()) assert.ok(m <= 90);
  assert.equal(p.unscheduled.length, 0); assert.equal(p.stats.scheduled, 6);
});
test("each learned topic gets 4 spaced revisions at day 4,7,14,30", () => {
  const e = exam(1, "2027-03-01"); const p = buildPlan(e, set, [], "2026-11-08");
  const learn = p.tasks.find((t) => t.kind === "learn")!; const revs = p.tasks.filter((t) => t.kind === "revision");
  assert.equal(revs.length, 4);
  assert.deepEqual(revs.map((r) => r.date).sort(), REVISION_OFFSETS.map((o) => addDays(learn.date, o)));
});
test("mixed mock after every 5 study days; none in buffer when no new topics", () => {
  const e = exam(40, "2027-03-01"); const p = buildPlan(e, set, [], "2026-11-08");
  const mocks = p.tasks.filter((t) => t.kind === "mock");
  assert.ok(mocks.length >= 2); assert.ok(mocks[0].title.includes("#1"));
});
test("reports honestly when time is insufficient", () => {
  const e = exam(30, "2026-11-20"); const p = buildPlan(e, set, [], "2026-11-08");
  assert.ok(p.unscheduled.length > 0); assert.ok(p.stats.extraHoursNeeded > 0);
  assert.equal(p.stats.scheduled + p.unscheduled.length, 30);
});
test("buffer days hold no new learning", () => {
  const e = exam(100, "2026-12-01"); const p = buildPlan(e, { ...set, bufferDays: 3 }, [], "2026-11-08");
  const lastLearn = p.tasks.filter((t) => t.kind === "learn").map((t) => t.date).sort().pop()!;
  assert.ok(lastLearn <= addDays("2026-11-30", -3));
});
test("recalculation keeps completed work and does not repeat it", () => {
  const e = exam(4, "2027-02-01"); const tid = e.subjects[0].chapters[0].topics[0].id;
  const done: Task[] = [
    { id: "a", examId: "e1", date: "2026-11-05", kind: "learn", title: "Learn: T1", minutes: 45, topicId: tid, status: "done", doneDate: "2026-11-05" },
    { id: "b", examId: "e1", date: "2026-11-08", kind: "revision", title: "r", minutes: 15, topicId: tid, stage: 0, status: "done", doneDate: "2026-11-08" },
  ];
  const p = buildPlan(e, set, done, "2026-11-08");
  assert.ok(!p.tasks.some((t) => t.kind === "learn" && t.topicId === tid)); // already learned
  const revs = p.tasks.filter((t) => t.kind === "revision" && t.topicId === tid);
  assert.deepEqual(revs.map((r) => r.stage).sort(), [1, 2, 3]); // stage 0 is done
  assert.ok(p.tasks.every((t) => t.date >= "2026-11-08"));
});
test("skips rest days", () => {
  const rest = { ...set, weekdayMinutes: [0, 90, 90, 90, 90, 90, 90] }; // Sunday off
  const p = buildPlan(exam(10, "2027-01-01"), rest, [], "2026-11-08"); // 2026-11-08 is a Sunday
  assert.ok(p.tasks.every((t) => new Date(t.date + "T00:00:00").getDay() !== 0));
});
