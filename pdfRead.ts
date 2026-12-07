// Reads a PDF or text file in the browser. Nothing is uploaded anywhere; only the extracted text is saved by the caller.
import { findHeadings, findTextHeadings, splitColumns, toLines, type Heading, type Line, type RawItem } from "./pdfText.ts";

export const MAX_BYTES = 60 * 1024 * 1024, MAX_PAGES = 600, MAX_OCR_PAGES = 150;
export type Parsed = { kind: "pdf" | "txt" | "docx" | "xlsx"; pages: string[]; headings: Heading[]; issues: string[]; ocrPages: number };

/** Looks for printed page numbers (a lone number at the top or bottom of a page) and reports gaps or order problems. */
export function checkPageOrder(pages: string[]): string[] {
  const nums: (number | null)[] = pages.map((p) => {
    const lines = p.split("\n").map((l) => l.trim()).filter(Boolean); const cand = [lines[lines.length - 1], lines[0]];
    for (const c of cand) { const m = c && /^(?:page\s*)?(\d{1,4})$/i.exec(c); if (m) return Number(m[1]); } return null;
  });
  const have = nums.filter((n) => n !== null).length; if (have < Math.max(4, pages.length * 0.5)) return [];
  const issues: string[] = []; let last: number | null = null, lastAt = 0;
  nums.forEach((n, i) => {
    if (n === null) return;
    if (last !== null && n < last && issues.length < 5) issues.push(`Page order looks wrong near page ${i + 1} (printed number ${n} after ${last}).`);
    else if (last !== null && n - last > 1 && n - last <= 20 && issues.length < 5) issues.push(`Possible missing page(s): printed numbers jump from ${last} to ${n} between pages ${lastAt} and ${i + 1}.`);
    last = n; lastAt = i + 1;
  });
  return issues;
}

export async function readFile(file: File, onProgress: (done: number, total: number, phase?: "ocr") => void): Promise<Parsed> {
  if (file.size > MAX_BYTES) throw new Error("This file is larger than 60 MB. Please split it into smaller parts.");
  const name = file.name.toLowerCase();
  if (name.endsWith(".txt") || file.type === "text/plain") return readText(await file.text());
  if (name.endsWith(".pdf") || file.type === "application/pdf") return readPdf(await file.arrayBuffer(), onProgress);
  if (name.endsWith(".docx")) return readDocx(await file.arrayBuffer());
  if (name.endsWith(".xlsx")) return readXlsx(file);
  if (name.endsWith(".csv")) return readCsv(await file.text());
  throw new Error("Supported files: PDF (including scanned), Word (.docx), Excel (.xlsx), CSV and TXT.");
}

function readText(text: string): Parsed {
  const pages: string[] = []; let cur = "";
  for (const line of text.replace(/\r/g, "").split("\n")) { if (cur.length + line.length > 3000 && cur) { pages.push(cur); cur = ""; } cur += line + "\n"; }
  if (cur.trim()) pages.push(cur);
  if (!pages.length) throw new Error("This text file is empty.");
  return { kind: "txt", pages, headings: findTextHeadings(pages), issues: [], ocrPages: 0 };
}

async function readPdf(data: ArrayBuffer, onProgress: (d: number, t: number, phase?: "ocr") => void): Promise<Parsed> {
  const pdfjs = await import("pdfjs-dist");
  const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
  if (pdf.numPages > MAX_PAGES) throw new Error(`This PDF has ${pdf.numPages} pages. The limit is ${MAX_PAGES}. Please split it.`);
  const pageLines: Line[][] = []; const pages: string[] = []; const issues: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const pg = await pdf.getPage(i); const tc = await pg.getTextContent();
    const items: RawItem[] = [];
    for (const it of tc.items) if ("str" in it) items.push({ str: it.str, x: it.transform[4], y: it.transform[5], size: Math.hypot(it.transform[2], it.transform[3]), w: it.width });
    const lines = splitColumns(items, pg.getViewport({ scale: 1 }).width).flatMap((c) => toLines(c)); pageLines.push(lines); pages.push(lines.map((l) => l.text).join("\n"));
    onProgress(i, pdf.numPages);
  }
  // Pages with almost no text are probably pictures: read them with OCR (runs on this device, free).
  const blank = pages.map((p, i) => (p.replace(/\s/g, "").length < 25 ? i : -1)).filter((i) => i >= 0);
  let ocrPages = 0;
  if (blank.length) {
    const todo = blank.slice(0, MAX_OCR_PAGES);
    if (blank.length > MAX_OCR_PAGES) issues.push(`${blank.length - MAX_OCR_PAGES} picture pages were not read because the OCR limit is ${MAX_OCR_PAGES} pages per file. Split the file to read them.`);
    const { createWorker } = await import("tesseract.js");
    const base = new URL(`${import.meta.env.BASE_URL}ocr`, location.href).href;
    const worker = await Promise.race([
      createWorker("eng", 1, { workerPath: `${base}/worker.min.js`, corePath: base, langPath: base, gzip: true }),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("Text recognition could not start. Check your internet connection and try again.")), 90000)),
    ]);
    try {
      let n = 0;
      for (const i of todo) {
        const page = await pdf.getPage(i + 1); const vp = page.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas"); canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
        await page.render({ canvas, viewport: vp }).promise;
        const { data } = await worker.recognize(canvas); const text = (data.text ?? "").trim();
        canvas.width = canvas.height = 0;
        if (text.replace(/\s/g, "").length >= 15) { pages[i] = text; pageLines[i] = text.split("\n").filter((l) => l.trim()).map((l) => ({ text: l.trim(), size: 10, y: 0, x: 0 }) as unknown as Line); ocrPages++; }
        onProgress(++n, todo.length, "ocr");
      }
    } finally { await worker.terminate(); }
  }
  const unreadable = pages.map((p, i) => (p.replace(/\s/g, "").length < 15 ? i + 1 : -1)).filter((i) => i > 0);
  if (unreadable.length) issues.push(`${unreadable.length} page(s) could not be read (${unreadable.slice(0, 12).join(", ")}${unreadable.length > 12 ? ", …" : ""}). They may be blank or very poor quality.`);
  if (unreadable.length === pdf.numPages) throw new Error("No readable text was found in this PDF, even with text recognition. Try a clearer scan.");
  issues.push(...checkPageOrder(pages));
  return { kind: "pdf", pages, headings: findHeadings(pageLines), issues, ocrPages };
}

async function readXlsx(file: File): Promise<Parsed> {
  const { default: readXlsxFile } = await import("read-excel-file/browser");
  const sheets = await readXlsxFile(file); const pages: string[] = []; const headings: Heading[] = [];
  for (const sh of sheets) {
    let cur = ""; let first = true;
    for (const row of sh.data) {
      const line = row.map((c) => (c === null || c === undefined ? "" : String(c))).join(" | ").replace(/(\s\|\s)+$/, "").trim(); if (!line) continue;
      if (cur.length + line.length > 3000 && cur) { pages.push(cur); cur = ""; }
      if (!cur) { cur = `[Sheet: ${sh.sheet}]\n`; if (first) { headings.push({ text: sh.sheet, page: pages.length + 1, tier: 1 }); first = false; } }
      cur += line + "\n";
    }
    if (cur.trim()) pages.push(cur);
  }
  if (!pages.length) throw new Error("No data was found in this Excel file.");
  return { kind: "xlsx", pages, headings, issues: [], ocrPages: 0 };
}

function readCsv(text: string): Parsed {
  const p = readText(text.replace(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/g, " | ")); return { ...p, kind: "txt" };
}

async function readDocx(data: ArrayBuffer): Promise<Parsed> {
  const mammoth = await import("mammoth");
  const html = (await mammoth.convertToHtml({ arrayBuffer: data })).value;
  const doc = new DOMParser().parseFromString(html, "text/html");
  const pages: string[] = []; const headings: Heading[] = []; let cur = "";
  const flush = () => { if (cur.trim()) pages.push(cur); cur = ""; };
  for (const el of Array.from(doc.body.children)) {
    const text = (el.textContent ?? "").replace(/\s+/g, " ").trim(); if (!text) continue;
    const m = /^H([1-6])$/.exec(el.tagName);
    if (cur.length + text.length > 3000 && cur) flush();
    if (m && text.length <= 90 && headings.length < 300) headings.push({ text, page: pages.length + 1, tier: Number(m[1]) <= 1 ? 1 : 2 });
    cur += text + "\n";
  }
  flush();
  if (!pages.length) throw new Error("No readable text was found in this Word file.");
  if (!headings.length) headings.push(...findTextHeadings(pages));
  return { kind: "docx", pages, headings, issues: [], ocrPages: 0 };
}
