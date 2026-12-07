// Finds multiple-choice questions inside extracted study material and keeps the page each one came from.
// It never invents anything: a question is kept only when its text, at least two options and an answer are really in the document.
export type Extracted = { text: string; options: string[]; answer: number; explanation: string; page: number; num: number; check?: boolean };
/** garbled = kept, but the text still looks odd (long options, leftover exam tags), so the student should check it. */
export type ExtractResult = { items: Extracted[]; withoutAnswer: number; found: number; garbled: number };

/** Mixed-up layouts (two columns read as one, exam headers inside options) produce nonsense; those are rejected rather than saved. */
const JUNK = /source\s*:|shift\s*\d|\bq\.\s*\d+|section\s*:|chosen option|question id|candidate|\bpage\s+\d+\s+of\b/i;
export function looksGarbled(text: string, options: string[]): boolean {
  return text.length > 450 || options.some((o) => o.length > 110) || JUNK.test(text) || options.some((o) => JUNK.test(o)) || new Set(options.map((o) => o.toLowerCase())).size < options.length;
}

const START = /^\s*(?:Q\.?\s*(\d{1,3})\s*[.):]?|(\d{1,3})\s*[.)])\s+(\S.{6,})$/;
const BARE = /^\s*Q\.?\s*(\d{1,3})\s*[.):]?\s*$/;
const TAGS = [/Source\s*:\s*\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}(?:\s*\|\s*Shift\s*\d+)?(?:\s*\|\s*Q\.?\s*\d+)?/gi, /Section\s*:\s*(?:Mathematics|Reasoning|General Awareness|General Intelligence(?: and| &)? Reasoning|General Science|English|Aptitude)/gi, /Chosen option on the right of the question indicates the option selected by the candidate\.?/gi];
const clean = (l: string) => TAGS.reduce((t, r) => t.replace(r, " "), l).replace(/\s+/g, " ").trim();
const ANS = /^\s*(?:ans(?:wer)?|correct(?:\s+answer)?)\s*[:.=\-]?\s*\(?([A-Ea-e1-5])\)?(?:\s|[.)]|$)/i;
const EXP = /^\s*(?:expl\w*|sol(?:ution)?)\s*[:.\-]\s*(.*)$/i;
const KEYHEAD = /^\s*(?:answers?\s*(?:key)?|answer\s*key)\s*[:\-]?\s*$/i;
const KEYPAIR = /(\d{1,3})\s*[-.:)]?\s*\(?([A-Ea-e])\)?(?=\s|,|;|$)/g;

const idx = (c: string) => (/\d/.test(c) ? Number(c) - 1 : c.toUpperCase().charCodeAt(0) - 65);

/** Splits "(a) 1 km (b) 2 km" style option lines. Markers must run in order (A, B, C ...) starting at option number `from`. */
function splitOpts(line: string, from: number): { before: string; opts: string[] } | null {
  const ms: { at: number; end: number }[] = [];
  for (const m of line.matchAll(/(?:^|\s)\(?([A-Ea-e])[).]\s+/g)) {
    if (m[1].toUpperCase().charCodeAt(0) - 65 === from + ms.length) ms.push({ at: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
  }
  if (!ms.length) return null;
  const opts = ms.map((x, i) => line.slice(x.end, i + 1 < ms.length ? ms[i + 1].at : line.length).replace(/[,;]\s*$/, "").trim());
  return opts.every(Boolean) ? { before: line.slice(0, ms[0].at).trim(), opts } : null;
}

export function extractQuestions(pages: string[]): ExtractResult {
  type Cur = { num: number; page: number; text: string; options: string[]; answer: number; exp: string; mode: "q" | "o" | "e" };
  const done: Extracted[] = []; let withoutAnswer = 0, found = 0, garbled = 0; let cur: Cur | null = null; let pending: Cur[] = []; let inKey = false;
  const close = () => { if (cur) { if (cur.options.length >= 2 && cur.text.trim()) { found++; pending.push(cur); } cur = null; } };
  const settle = (key: Map<number, number>) => {
    for (const q of pending) {
      const odd = looksGarbled(q.text, q.options); if (odd) garbled++;
      const a = q.answer >= 0 ? q.answer : (key.get(q.num) ?? -1);
      if (a >= 0 && a < q.options.length) done.push({ text: q.text.trim(), options: q.options, answer: a, explanation: q.exp.trim(), page: q.page, num: q.num, ...(odd && { check: true }) }); else withoutAnswer++;
    }
    pending = [];
  };
  let key = new Map<number, number>();
  // Running headers and footers: the same line sitting at the very top or bottom of many pages.
  const edges = (pg: string) => { const ls = pg.split("\n").map((x) => x.trim()).filter(Boolean); return new Set([...ls.slice(0, 2), ...ls.slice(-2)]); };
  const freq = new Map<string, number>(); for (const pg of pages) for (const l of edges(pg)) if (l.length > 15) freq.set(l, (freq.get(l) ?? 0) + 1);
  const repeated = (l: string, pg: string) => pages.length >= 5 && l.length > 15 && !ANS.test(l) && !EXP.test(l) && !START.test(l) && !BARE.test(l) && !/^\(?[A-Ea-e][).]\s/.test(l) && edges(pg).has(l) && (freq.get(l) ?? 0) >= Math.max(4, pages.length * 0.3);
  pages.forEach((pg, pi) => {
    for (const raw of pg.split("\n")) {
      if (repeated(raw.trim(), pg)) continue;
      const line = clean(raw); if (!line) continue;
      if (KEYHEAD.test(line)) { close(); inKey = true; key = new Map(); continue; }
      if (inKey) {
        const pairs = [...line.matchAll(KEYPAIR)];
        if (pairs.length && pairs.join("").length >= line.replace(/\s/g, "").length * 0.6) { for (const m of pairs) key.set(Number(m[1]), idx(m[2])); continue; }
        settle(key); inKey = false; key = new Map();
      }
      let m: RegExpMatchArray | null;
      if ((m = line.match(BARE))) { close(); cur = { num: Number(m[1]), page: pi + 1, text: "", options: [], answer: -1, exp: "", mode: "q" }; continue; }
      if ((m = line.match(START)) && !(cur && cur.mode === "o" && splitOpts(line, cur.options.length))) {
        close(); const qn = Number(m[1] ?? m[2]); const qt = m[3]; cur = { num: qn, page: pi + 1, text: qt, options: [], answer: -1, exp: "", mode: "q" };
        const sp = splitOpts(qt, 0); if (sp && sp.opts.length >= 2 && sp.before.length > 5) { cur.text = sp.before; cur.options = sp.opts; cur.mode = "o"; }
        continue;
      }
      if (!cur) continue;
      if (cur.mode !== "e") {
        const sp = splitOpts(line, cur.options.length);
        if (sp && (sp.before === "" || cur.mode === "q" || cur.options.length)) {
          if (sp.before) { if (cur.mode === "q") cur.text += " " + sp.before; else cur.options[cur.options.length - 1] += " " + sp.before; }
          cur.options.push(...sp.opts); cur.mode = "o"; continue;
        }
      }
      if ((m = line.match(ANS))) { cur.answer = idx(m[1]); cur.mode = "e"; continue; }
      if ((m = line.match(EXP))) { cur.exp = m[1]; cur.mode = "e"; continue; }
      if (cur.mode === "q") cur.text += (cur.text ? " " : "") + line; else if (cur.mode === "e") cur.exp += " " + line; else if (cur.options.length) cur.options[cur.options.length - 1] += " " + line;
    }
  });
  close(); settle(key);
  return { items: done, withoutAnswer, found, garbled };
}
