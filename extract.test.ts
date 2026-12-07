import { test } from "node:test"; import assert from "node:assert/strict";
import { extractQuestions } from "../src/lib/extract.ts";

test("extracts questions with inline answers and page numbers", () => {
  const r = extractQuestions(["1. What is 20% of 50?\nA) 5\nB) 10\nC) 15\nD) 20\nAns: B\nExplanation: 20/100 x 50 = 10", "2. Ratio of 2:3 equals?\n(a) 0.5 (b) 0.66 (c) 0.75 (d) 1\nAnswer: (b)"]);
  assert.equal(r.items.length, 2); assert.equal(r.items[0].answer, 1); assert.equal(r.items[0].page, 1); assert.match(r.items[0].explanation, /20\/100/);
  assert.equal(r.items[1].page, 2); assert.equal(r.items[1].options.length, 4); assert.equal(r.items[1].answer, 1);
});
test("uses an answer key that comes later and counts questions without any answer", () => {
  const r = extractQuestions(["1. First question here?\nA) x\nB) y\n2. Second question here?\nA) p\nB) q\n3. Third question here?\nA) m\nB) n\nAnswer Key\n1-b 2-a"]);
  assert.deepEqual(r.items.map((i) => i.answer), [1, 0]); assert.equal(r.withoutAnswer, 1); assert.equal(r.found, 3);
});
test("ignores ordinary numbered text that has no options", () => {
  const r = extractQuestions(["1. Introduction to percentages in daily life\nPercentages are everywhere."]); assert.equal(r.items.length, 0); assert.equal(r.found, 0);
});

import { checkPageOrder } from "../src/lib/pdfRead.ts";
test("detects a missing printed page and wrong order", () => {
  const mk = (n: number) => `Some text on the page\n${n}`;
  assert.deepEqual(checkPageOrder([mk(1), mk(2), mk(3), mk(4), mk(5)]), []);
  assert.match(checkPageOrder([mk(1), mk(2), mk(4), mk(5), mk(6)])[0], /missing/);
  assert.match(checkPageOrder([mk(1), mk(2), mk(3), mk(2), mk(5)])[0], /order/);
  assert.deepEqual(checkPageOrder(["a", "b"]), []);
});

test("removes exam tags from questions and flags oddly long options instead of dropping them", () => {
  const r = extractQuestions(["Q.12 A shopkeeper buys an article for 800 and sells it for 920. What is the profit percentage? Source: 15 Jun 2026 | Shift 2 | Q.12 Section : Mathematics\nA) 10%\nB) 12%\nC) 15%\nD) 20%\nAnswer: C", "2. Tiny odd question about something?\nA) " + "x".repeat(150) + "\nB) y\nAnswer: B"]);
  assert.equal(r.items.length, 2); assert.ok(!/Source|Shift|Section/.test(r.items[0].text)); assert.equal(r.items[0].num, 12); assert.equal(r.items[0].answer, 2);
  assert.equal(r.items[1].check, true); assert.equal(r.garbled, 1);
});
test("drops running headers that repeat on many pages", () => {
  const pg = (n: number) => `RRB NTPC UG CBT-1 | Previous Year Questions\n${n}. What is ${n} plus one exactly?\nA) ${n}\nB) ${n + 1}\nAnswer: B`;
  const r = extractQuestions([1, 2, 3, 4, 5, 6].map(pg)); assert.equal(r.items.length, 6); assert.ok(r.items.every((q) => !q.options.some((o) => o.includes("RRB"))));
});

test("reads options printed two per line", () => {
  const r = extractQuestions(["3. A boy rode his bicycle northwards, then turned left. How far did he ride northwards initially?\n(a) 1 km (b) 2km\n(c) 3 km (d) 5 km.\nAnswer: (b)"]);
  assert.equal(r.items.length, 1); assert.deepEqual(r.items[0].options, ["1 km", "2km", "3 km", "5 km."]); assert.equal(r.items[0].answer, 1);
});
test("reads options split across a question line and following lines", () => {
  const r = extractQuestions(["4. Find x if 2x = 10 and x is positive? (a) 3 (b) 4\n(c) 5 (d) 6\nAns: c"]);
  assert.equal(r.items[0].options.length, 4); assert.equal(r.items[0].answer, 2);
});
test("question number on its own tag line, text on following lines", () => {
  const r = extractQuestions(["Q.3 Source: 15 Jun 2026 | Shift 2 | Q.13 Section : Mathematics\nA shopkeeper buys an article for Rs 800 and\nsells it for Rs 920. What is his profit\npercentage?\n(a) 10% (b) 12%\n(c) 15% (d) 20%\nAns. (c)"]);
  assert.equal(r.items.length, 1); assert.match(r.items[0].text, /^A shopkeeper.*percentage\?$/); assert.equal(r.items[0].answer, 2); assert.equal(r.items[0].num, 3);
});
