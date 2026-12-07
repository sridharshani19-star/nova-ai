import test from "node:test";
import assert from "node:assert/strict";
import { duplicateSubjects, moveItem, newChapter, newSubject, newTopic, nextTopic, statusCounts, streak, daysUntil, searchExams, countTopics, type Exam } from "../src/lib/model.ts";

const build = () => {
  const s = newSubject("Mathematics"), c = newChapter("Percentage"), a = newTopic("Basics"), b = newTopic("Successive Percentage");
  b.priority = "highest"; a.status = "mastered"; a.mastery = 100;
  c.topics = [a, b]; s.chapters = [c]; return [s];
};

test("duplicate gives new ids and resets progress", () => {
  const src = build(); const dup = duplicateSubjects(src);
  assert.notEqual(dup[0].id, src[0].id); assert.notEqual(dup[0].chapters[0].topics[0].id, src[0].chapters[0].topics[0].id);
  assert.equal(dup[0].chapters[0].topics[0].status, "not_started"); assert.equal(dup[0].chapters[0].topics[0].mastery, 0);
  assert.equal(dup[0].chapters[0].topics[1].priority, "highest"); // structure and priorities kept
  assert.equal(src[0].chapters[0].topics[0].status, "mastered"); // source untouched
});
test("moveItem swaps neighbours and ignores edges", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(moveItem(items, "b", "up").map((x) => x.id), ["b", "a", "c"]);
  assert.deepEqual(moveItem(items, "a", "up"), items); assert.deepEqual(moveItem(items, "c", "down"), items);
});
test("counts, next topic by priority, status", () => {
  const s = build(); assert.equal(countTopics(s), 2);
  assert.deepEqual(statusCounts(s), { not_started: 1, learning: 0, practising: 0, mastered: 1 });
  assert.equal(nextTopic(s)?.topic.name, "Successive Percentage");
});
test("days until and streak", () => {
  const now = new Date(2026, 10, 8);
  assert.equal(daysUntil("2026-11-18", now), 10); assert.equal(daysUntil("2026-11-05", now), -3); assert.equal(daysUntil(null, now), null);
  assert.equal(streak(new Set(["2026-11-08", "2026-11-07", "2026-11-06", "2026-11-03"]), now), 3);
  assert.equal(streak(new Set(["2026-11-07", "2026-11-06"]), now), 2); // today not yet studied
  assert.equal(streak(new Set(["2026-11-01"]), now), 0);
});
test("search finds across levels", () => {
  const e: Exam = { id: "e1", name: "RRB NTPC", examDate: null, targetScore: null, status: "active", createdAt: 0, subjects: build() };
  assert.equal(searchExams([e], "percent").length, 2); assert.equal(searchExams([e], "p").length, 0);
});
