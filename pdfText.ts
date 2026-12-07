// Text-layout helpers that turn raw PDF text items into lines and heading candidates. Pure and unit-tested.
export type RawItem = { str: string; x: number; y: number; size: number; w?: number };
export type Line = { text: string; size: number; y: number };
export type Heading = { text: string; page: number; tier: 1 | 2 };

/** Group text items on the same baseline into lines (top to bottom, left to right). */
export function toLines(items: RawItem[]): Line[] {
  const rows: { y: number; items: RawItem[] }[] = [];
  for (const it of items) {
    if (!it.str.trim()) continue;
    const row = rows.find((r) => Math.abs(r.y - it.y) < Math.max(2, it.size * 0.4));
    if (row) row.items.push(it); else rows.push({ y: it.y, items: [it] });
  }
  return rows.sort((a, b) => b.y - a.y).map((r) => {
    const its = r.items.sort((a, b) => a.x - b.x);
    const text = its.map((i) => i.str).join(" ").replace(/\s+/g, " ").trim();
    const size = its.reduce((m, i) => Math.max(m, i.size), 0);
    return { text, size: Math.round(size * 2) / 2, y: r.y };
  });
}

/**
 * Pages printed in two columns must be read column by column. If we group by baseline, text from the left and right columns gets glued
 * into one line. Finds a clear vertical gutter near the middle of the page and returns [leftColumn, rightColumn]; otherwise one group.
 */
export function splitColumns(items: RawItem[], pageWidth: number): RawItem[][] {
  const real = items.filter((i) => i.str.trim());
  const width = (i: RawItem) => i.w && i.w > 0 ? i.w : i.str.length * i.size * 0.5;
  const narrow = real.filter((i) => width(i) < pageWidth * 0.55);
  if (pageWidth <= 0 || narrow.length < 20) return [real];
  const BIN = 3, n = Math.ceil(pageWidth / BIN); const cover = new Array<number>(n).fill(0);
  for (const i of narrow) for (let b = Math.max(0, Math.floor(i.x / BIN)); b <= Math.min(n - 1, Math.floor((i.x + width(i)) / BIN)); b++) cover[b]++;
  // A few lines (a running header, a full-width title) may cross the gutter; tolerate up to 4% of the items.
  const slack = Math.max(1, Math.floor(narrow.length * 0.04));
  let best = { from: -1, len: 0 }, run = { from: -1, len: 0 };
  for (let b = Math.floor(n * 0.3); b <= Math.ceil(n * 0.7); b++) {
    if (cover[b] <= slack) { if (run.from < 0) run = { from: b, len: 0 }; run.len++; if (run.len > best.len) best = { ...run }; } else run = { from: -1, len: 0 };
  }
  let mid = (best.from + best.len / 2) * BIN;
  if (best.len * BIN < 8) {
    // Tightly packed columns: look for two clusters of left edges far apart (e.g. x=40 and x=310).
    const starts = new Map<number, number>(); for (const i of narrow) { const k = Math.round(i.x / 4) * 4; starts.set(k, (starts.get(k) ?? 0) + 1); }
    const top = [...starts.entries()].filter(([x, c]) => c >= narrow.length * 0.12 && x > pageWidth * 0.3 && x < pageWidth * 0.75).sort((a, b) => b[1] - a[1])[0];
    const first = [...starts.entries()].filter(([x, c]) => c >= narrow.length * 0.12 && x < pageWidth * 0.5).sort((a, b) => b[1] - a[1])[0];
    if (!top || !first || top[0] - first[0] < pageWidth * 0.25) return [real];
    mid = top[0] - 2;
  }
  const left = real.filter((i) => i.x < mid), right = real.filter((i) => i.x >= mid);
  const nl = narrow.filter((i) => i.x < mid).length, nr = narrow.length - nl;
  if (nl < narrow.length * 0.25 || nr < narrow.length * 0.25) return [real];
  return [left, right];
}

/** The most common font size by character count = body text size. */
export function bodySize(pages: Line[][]): number {
  const w = new Map<number, number>();
  for (const p of pages) for (const l of p) w.set(l.size, (w.get(l.size) ?? 0) + l.text.length);
  let best = 0, bw = -1;
  for (const [s, c] of w) if (c > bw) { best = s; bw = c; }
  return best;
}

const NUMBERISH = /^[\d\s.,:/()-]+$/;
const CHAPTER_WORD = /^(chapter|unit|lesson|module|part)\s+[\dIVXivx]+/i;

/** Heading candidates from font sizes (PDFs). The largest heading size is tier 1, the next is tier 2. */
export function findHeadings(pages: Line[][]): Heading[] {
  const body = bodySize(pages);
  const cands: { text: string; size: number; page: number }[] = [];
  pages.forEach((lines, i) => {
    for (const l of lines) {
      const t = l.text;
      if (t.length < 3 || t.length > 90 || NUMBERISH.test(t) || /[.!?]$/.test(t)) continue;
      if (l.size >= body * 1.2 || CHAPTER_WORD.test(t)) cands.push({ text: t, size: l.size, page: i + 1 });
    }
  });
  // A line that appears on many pages is a running header or footer, not a chapter heading.
  const pagesWith = new Map<string, Set<number>>(); for (const c of cands) { const k = c.text.toLowerCase(); (pagesWith.get(k) ?? pagesWith.set(k, new Set()).get(k)!).add(c.page); }
  const isRunning = (t: string) => pages.length >= 4 && (pagesWith.get(t.toLowerCase())?.size ?? 0) >= Math.max(3, pages.length * 0.25);
  for (let i = cands.length - 1; i >= 0; i--) if (isRunning(cands[i].text)) cands.splice(i, 1);
  const sizes = [...new Set(cands.map((c) => c.size))].sort((a, b) => b - a);
  const seen = new Set<string>();
  const out: Heading[] = [];
  for (const c of cands) {
    const rank = sizes.indexOf(c.size);
    if (rank > 1 && !CHAPTER_WORD.test(c.text)) continue;
    const key = c.text.toLowerCase();
    if (seen.has(key)) continue; // running headers repeat on every page
    seen.add(key);
    out.push({ text: c.text, page: c.page, tier: CHAPTER_WORD.test(c.text) || rank === 0 ? 1 : 2 });
  }
  return out.slice(0, 300);
}

/** Heading candidates for plain-text files (no font sizes available). */
export function findTextHeadings(pageTexts: string[]): Heading[] {
  const out: Heading[] = []; const seen = new Set<string>();
  pageTexts.forEach((txt, i) => {
    for (const raw of txt.split(/\r?\n/)) {
      const t = raw.trim();
      if (t.length < 3 || t.length > 90 || NUMBERISH.test(t) || /[.!?]$/.test(t)) continue;
      const tier1 = CHAPTER_WORD.test(t);
      const tier2 = /^\d+(\.\d+)+\s+\S/.test(t) || (t === t.toUpperCase() && /[A-Z]{3}/.test(t) && t.split(" ").length <= 8);
      if ((tier1 || tier2) && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); out.push({ text: t, page: i + 1, tier: tier1 ? 1 : 2 }); }
    }
  });
  return out.slice(0, 300);
}

/** Split page texts into storage groups that stay far below Firestore's 1 MB document limit. */
export function groupPages(pages: string[], maxPages = 10, maxChars = 200_000): { from: number; pages: string[] }[] {
  const groups: { from: number; pages: string[] }[] = [];
  let cur: string[] = [], chars = 0, from = 1;
  pages.forEach((p, i) => {
    const txt = p.slice(0, 100_000);
    if (cur.length && (cur.length >= maxPages || chars + txt.length > maxChars)) { groups.push({ from, pages: cur }); cur = []; chars = 0; from = i + 1; }
    cur.push(txt); chars += txt.length;
  });
  if (cur.length) groups.push({ from, pages: cur });
  return groups;
}

export function snippets(pages: string[], term: string, limit = 30) {
  const t = term.trim().toLowerCase(); if (t.length < 2) return [];
  const out: { page: number; text: string }[] = [];
  pages.forEach((p, i) => {
    const low = p.toLowerCase(); let at = low.indexOf(t);
    while (at >= 0 && out.length < limit) {
      out.push({ page: i + 1, text: (at > 50 ? "…" : "") + p.slice(Math.max(0, at - 50), at + t.length + 90).replace(/\s+/g, " ") + "…" });
      at = low.indexOf(t, at + 400); // at most a few hits per page
    }
  });
  return out;
}

import { newChapter, newTopic, type Subject } from "./model.ts";
/**
 * Adds the selected headings to a subject. Tier-1 headings become chapters, tier-2 become topics of the most recent
 * chapter heading. Existing chapters/topics are matched by name (case-insensitive) and never duplicated.
 */
export function mergeHeadings(subject: Subject, headings: Heading[], selected: Set<number>): { subject: Subject; chapters: number; topics: number } {
  const chapters = subject.chapters.map((c) => ({ ...c, topics: [...c.topics] }));
  let added = { c: 0, t: 0 }, cur: (typeof chapters)[number] | null = null;
  const chapterFor = (name: string) => {
    let c = chapters.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!c) { c = newChapter(name); chapters.push(c); added.c++; }
    return c;
  };
  headings.forEach((h, i) => {
    if (h.tier === 1) { if (selected.has(i)) cur = chapterFor(h.text); else cur = chapters.find((x) => x.name.toLowerCase() === h.text.toLowerCase()) ?? null; return; }
    if (!selected.has(i)) return;
    const c = cur ?? chapterFor("General");
    if (!c.topics.some((t) => t.name.toLowerCase() === h.text.toLowerCase())) { c.topics.push(newTopic(h.text)); added.t++; }
  });
  return { subject: { ...subject, chapters }, chapters: added.c, topics: added.t };
}
