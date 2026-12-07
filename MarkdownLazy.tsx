import { lazy, Suspense } from "react";

// The formatting and maths code is large, so it is loaded only when an AI answer or lesson is shown.
const Markdown = lazy(() => import("./Markdown.tsx"));
export default function MarkdownLazy({ text }: { text: string }) {
  return <Suspense fallback={<div className="whitespace-pre-wrap text-sm">{text}</div>}><Markdown text={text} /></Suspense>;
}
