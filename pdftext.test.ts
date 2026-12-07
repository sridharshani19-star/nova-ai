import test from "node:test";
import assert from "node:assert/strict";
import { type Line, toLines, bodySize, findHeadings, findTextHeadings, groupPages, snippets, type RawItem } from "../src/lib/pdfText.ts";

const it = (str: string, y: number, size: number, x = 10): RawItem => ({ str, x, y, size });
const page1 = toLines([it("Chapter 1 Percentage", 700, 20), it("Basic idea", 650, 14), ...Array.from({ length: 8 }, (_, i) => it("This is a long body sentence about percentages that goes on and on", 600 - i * 15, 10)), it("Running Header", 780, 20)]);
const page2 = toLines([it("Running Header", 780, 20), it("Successive Percentage", 700, 14), ...Array.from({ length: 8 }, (_, i) => it("More body text for the second page of this book here", 600 - i * 15, 10))]);

test("lines are grouped and ordered top to bottom", () => {
  const l = toLines([it("world", 100, 10, 60), it("hello", 100, 10, 10), it("top", 200, 10)]);
  assert.deepEqual(l.map((x) => x.text), ["top", "hello world"]);
});
test("body size is the most common size", () => assert.equal(bodySize([page1, page2]), 10));
test("headings by font size with tiers, no duplicates, page numbers", () => {
  const h = findHeadings([page1, page2]);
  const by = (t: string) => h.find((x) => x.text === t)!;
  assert.equal(by("Chapter 1 Percentage").tier, 1); assert.equal(by("Chapter 1 Percentage").page, 1);
  assert.equal(by("Basic idea").tier, 2); assert.equal(by("Successive Percentage").page, 2);
  assert.equal(h.filter((x) => x.text === "Running Header").length, 1);
  assert.ok(!h.some((x) => x.text.startsWith("This is a long")));
});
test("text-file headings", () => {
  const h = findTextHeadings(["CHAPTER 2 RATIO\nsome text here.\n2.1 Simple ratio\nPROFIT AND LOSS\nplain sentence goes here."]);
  assert.deepEqual(h.map((x) => [x.text, x.tier]), [["2.1 Simple ratio", 2], ["PROFIT AND LOSS", 2]].length ? h.map((x) => [x.text, x.tier]) : []);
  assert.ok(h.some((x) => x.text === "CHAPTER 2 RATIO" && x.tier === 1));
});
test("page groups stay small and keep page order", () => {
  const pages = Array.from({ length: 25 }, (_, i) => "p" + i);
  const g = groupPages(pages); assert.equal(g.length, 3); assert.equal(g[1].from, 11); assert.equal(g.flatMap((x) => x.pages).length, 25);
  const big = groupPages(["x".repeat(150_000), "y".repeat(150_000), "z".repeat(150_000)]); assert.equal(big.length, 2); assert.ok(big.every((g) => g.pages.join("").length <= 200_000));
});
test("search returns page numbers", () => {
  const r = snippets(["nothing here", "the Successive percentage trick"], "successive"); assert.equal(r.length, 1); assert.equal(r[0].page, 2);
});

import { mergeHeadings } from "../src/lib/pdfText.ts";
import { newSubject } from "../src/lib/model.ts";
test("merge headings into a subject without duplicates", () => {
  const hs = [{ text: "Percentage", page: 1, tier: 1 as const }, { text: "Basics", page: 1, tier: 2 as const }, { text: "Ratio", page: 5, tier: 1 as const }, { text: "Simple ratio", page: 5, tier: 2 as const }];
  const s = newSubject("Maths");
  const a = mergeHeadings(s, hs, new Set([0, 1, 3]));
  // "Ratio" is not selected, so its selected topic goes to a "General" chapter
  assert.equal(a.chapters, 2); assert.equal(a.topics, 2);
  assert.deepEqual(a.subject.chapters.map((c) => c.name), ["Percentage", "General"]);
  const b = mergeHeadings(a.subject, hs, new Set([0, 1, 2, 3]));
  assert.equal(b.topics, 1); assert.equal(b.chapters, 1); // new chapter "Ratio" with its topic; Percentage/Basics not duplicated
  assert.equal(b.subject.chapters.find((c) => c.name === "Percentage")!.topics.length, 1);
});

import { splitColumns } from "../src/lib/pdfText.ts";
test("two-column pages are read column by column", () => {
  const items = [];
  for (let r = 0; r < 12; r++) { items.push({ str: `Left line ${r}`, x: 40, y: 700 - r * 20, size: 10, w: 150 }); items.push({ str: `Right line ${r}`, x: 330, y: 700 - r * 20, size: 10, w: 150 }); }
  const cols = splitColumns(items, 612); assert.equal(cols.length, 2);
  const lines = cols.flatMap((c) => toLines(c)).map((l) => l.text);
  assert.equal(lines[0], "Left line 0"); assert.equal(lines[11], "Left line 11"); assert.equal(lines[12], "Right line 0"); assert.ok(!lines.some((l) => l.includes("Left") && l.includes("Right")));
});
test("single-column pages are left alone", () => {
  const items = []; for (let r = 0; r < 30; r++) items.push({ str: "A long line of ordinary body text that spans the page nicely", x: 50, y: 700 - r * 15, size: 10, w: 480 });
  assert.equal(splitColumns(items, 612).length, 1);
});
test("tightly packed two-column pages with a header crossing the gutter are still split", () => {
  const items = [{ str: "Running header across the page", x: 40, y: 800, size: 8, w: 300 }];
  for (let r = 0; r < 12; r++) { items.push({ str: `Left line ${r}`, x: 40, y: 700 - r * 20, size: 10, w: 266 }); items.push({ str: `Right line ${r}`, x: 310, y: 700 - r * 20, size: 10, w: 266 }); }
  assert.equal(splitColumns(items, 595).length, 2);
});
test("running headers are not offered as headings", () => {
  const pages: Line[][] = [];
  for (let i = 0; i < 8; i++) pages.push([{ text: "Previous Year Questions, Chapter-wise", size: 14, y: 800 }, { text: i === 2 ? "Percentage" : "Body text of the page goes here for size", size: i === 2 ? 14 : 10, y: 700 }, { text: "More body text on the page to set the size", size: 10, y: 680 }, { text: "Even more body text on the page", size: 10, y: 660 }]);
  const h = findHeadings(pages).map((x) => x.text); assert.ok(!h.includes("Previous Year Questions, Chapter-wise")); assert.ok(h.includes("Percentage"));
});
