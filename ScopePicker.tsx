import type { Exam } from "../lib/model.ts";
import type { Scope } from "../lib/quiz.ts";

export function scopeNames(exam: Exam, sc: Scope) {
  const s = exam.subjects.find((x) => x.id === sc.subjectId), c = s?.chapters.find((x) => x.id === sc.chapterId), t = c?.topics.find((x) => x.id === sc.topicId);
  return { subjectName: s?.name ?? "", chapterName: c?.name ?? "", topicName: t?.name ?? "" };
}
export const scopeLevel = (sc: Scope) => (sc.topicId ? "topic" : sc.chapterId ? "chapter" : sc.subjectId ? "subject" : "full") as "topic" | "chapter" | "subject" | "full";

/** Subject > Chapter > Topic selects from the active syllabus. Empty = whole exam. */
export function ScopePicker({ exam, value, onChange, idp = "sp" }: { exam: Exam; value: Scope; onChange: (s: Scope) => void; idp?: string }) {
  const s = exam.subjects.find((x) => x.id === value.subjectId), c = s?.chapters.find((x) => x.id === value.chapterId);
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <div><label className="label" htmlFor={idp + "s"}>Subject</label>
        <select id={idp + "s"} className="input" value={value.subjectId ?? ""} onChange={(e) => onChange({ subjectId: e.target.value || undefined })}><option value="">All subjects</option>{exam.subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
      <div><label className="label" htmlFor={idp + "c"}>Chapter</label>
        <select id={idp + "c"} className="input" disabled={!s} value={value.chapterId ?? ""} onChange={(e) => onChange({ subjectId: value.subjectId, chapterId: e.target.value || undefined })}><option value="">All chapters</option>{s?.chapters.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
      <div><label className="label" htmlFor={idp + "t"}>Topic</label>
        <select id={idp + "t"} className="input" disabled={!c} value={value.topicId ?? ""} onChange={(e) => onChange({ ...value, topicId: e.target.value || undefined })}><option value="">All topics</option>{c?.topics.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
    </div>
  );
}
