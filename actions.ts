// All Firestore writes live here. Every path is under users/{uid}, which firestore.rules restricts to that user.
import { createUserWithEmailAndPassword, GoogleAuthProvider, sendPasswordResetEmail, signInWithPopup, deleteUser, EmailAuthProvider, reauthenticateWithCredential, signInWithEmailAndPassword, signOut, updateProfile } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, getDocs, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { auth, db } from "../firebase.ts";
import { dayKey, duplicateSubjects, newSubject, uid, type Exam, type Subject } from "./model.ts";
import { buildPlan, type PlanResult, type PlanSettings, type Task } from "./planner.ts";
import { groupPages, type Heading } from "./pdfText.ts";
import { updateTopicMastery, type MockSet, type Attempt, type Difficulty, type QSource, type Question } from "./quiz.ts";
import type { Conversation, Formula, Lesson } from "./content.ts";
import type { Reminder } from "./reminders.ts";
import type { Profile } from "../store.tsx";

const me = () => { const u = auth.currentUser; if (!u) throw new Error("Not signed in"); return u.uid; };
const examRef = (id: string) => doc(db, `users/${me()}/exams/${id}`);

export function friendlyAuthError(e: unknown) {
  const code = (e as { code?: string }).code ?? "";
  const map: Record<string, string> = {
    "auth/invalid-credential": "Incorrect email or password", "auth/wrong-password": "Incorrect email or password", "auth/user-not-found": "Incorrect email or password",
    "auth/email-already-in-use": "An account with this email already exists", "auth/weak-password": "Password must be at least 8 characters",
    "auth/invalid-email": "Enter a valid email", "auth/too-many-requests": "Too many attempts. Please wait and try again.",
    "auth/network-request-failed": "Network problem. Check your internet connection.", "auth/popup-closed-by-user": "Google sign-in was cancelled.", "auth/popup-blocked": "Your browser blocked the Google pop-up. Allow pop-ups and try again.", "auth/operation-not-allowed": "Email/Password sign-in is not enabled in Firebase Authentication.",
  };
  return map[code] ?? (e as Error).message ?? "Something went wrong";
}

export async function register(name: string, email: string, password: string) {
  if (password.length < 8) throw Object.assign(new Error(), { code: "auth/weak-password" });
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(cred.user, { displayName: name.trim() });
  const profile: Profile = { displayName: name.trim(), theme: "dark", language: "en", dailyTargetMin: 120, masteryPct: 80, previousShare: 50, activeExamId: null };
  await setDoc(doc(db, `users/${cred.user.uid}`), profile);
}
export const login = (email: string, password: string) => signInWithEmailAndPassword(auth, email.trim(), password);
export const loginWithGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email.trim());
export const logout = () => signOut(auth);

export const updateSettings = (patch: Partial<Profile>) => updateDoc(doc(db, `users/${me()}`), patch);
export const setActiveExam = (id: string) => updateSettings({ activeExamId: id });

export async function createExam(input: { name: string; examDate: string | null; targetScore: number | null; subjects: string[] }, makeActive: boolean) {
  const ref = await addDoc(collection(db, `users/${me()}/exams`), {
    name: input.name.trim(), examDate: input.examDate || null, targetScore: input.targetScore, status: "active", createdAt: Date.now(),
    subjects: [...new Set(input.subjects.map((s) => s.trim()).filter(Boolean))].map(newSubject),
  });
  if (makeActive) await setActiveExam(ref.id);
}
export const patchExam = (id: string, patch: Partial<Pick<Exam, "name" | "examDate" | "targetScore" | "status">>) => updateDoc(examRef(id), patch);
export const saveSubjects = (id: string, subjects: Subject[]) => updateDoc(examRef(id), { subjects });
export const removeExam = (id: string) => deleteDoc(examRef(id));
export async function duplicateExam(e: Exam) {
  await addDoc(collection(db, `users/${me()}/exams`), {
    name: `${e.name.slice(0, 110)} (copy)`, examDate: e.examDate, targetScore: e.targetScore, status: "active", createdAt: Date.now(), subjects: duplicateSubjects(e.subjects),
  });
}

export const markNotesRead = async (ids: string[]) => {
  const b = writeBatch(db); ids.forEach((id) => b.update(doc(db, `users/${me()}/notifications/${id}`), { read: true })); await b.commit();
};

const COLLECTIONS = ["exams", "notifications", "studySessions", "tasks", "plans", "documents", "questions", "attempts", "formulas", "reminders", "mocks", "conversations", "lessons"];

/* ---------- Planner ---------- */
const taskRef = (id: string) => doc(db, `users/${me()}/tasks/${id}`);
async function commitChunks(ops: ((b: ReturnType<typeof writeBatch>) => void)[]) {
  for (let i = 0; i < ops.length; i += 400) { const b = writeBatch(db); ops.slice(i, i + 400).forEach((f) => f(b)); await b.commit(); }
}
export const savePlanSettings = (examId: string, s: PlanSettings) => setDoc(doc(db, `users/${me()}/plans/${examId}`), s);

/** Replaces upcoming planned tasks with a fresh plan. Done tasks and your own custom tasks are kept; overdue pending tasks become "missed". */
export async function generatePlan(exam: Exam, settings: PlanSettings, tasks: Task[]): Promise<PlanResult> {
  const today = dayKey(new Date());
  const mine = tasks.filter((t) => t.examId === exam.id);
  const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = [];
  const keep: Task[] = [];
  for (const t of mine) {
    if (t.status === "pending" && t.date < today) { ops.push((b) => b.update(taskRef(t.id), { status: "missed" })); keep.push({ ...t, status: "missed" }); }
    else if (t.status === "pending" && t.kind !== "custom") ops.push((b) => b.delete(taskRef(t.id)));
    else keep.push(t);
  }
  const result = buildPlan(exam, settings, keep, today);
  if (result.error) return result;
  await savePlanSettings(exam.id, settings);
  for (const t of result.tasks) { const id = uid(); ops.push((b) => b.set(taskRef(id), t)); }
  await commitChunks(ops);
  return result;
}

/** Done logs the planned minutes as study time (id = task id, so Undo removes exactly that entry). */
export async function setTaskDone(t: Task, done: boolean, exam?: Exam) {
  const b = writeBatch(db); const uidv = me();
  b.update(taskRef(t.id), done ? { status: "done", doneDate: dayKey(new Date()) } : { status: "pending", doneDate: null });
  const sess = doc(db, `users/${uidv}/studySessions/${t.id}`);
  if (done) b.set(sess, { startedAt: Date.now(), seconds: t.minutes * 60, examId: t.examId, topicId: t.topicId ?? null, taskId: t.id }); else b.delete(sess);
  await b.commit();
  if (done && t.kind === "learn" && t.topicId && exam) {
    const subjects = exam.subjects.map((s) => ({ ...s, chapters: s.chapters.map((c) => ({ ...c, topics: c.topics.map((x) => (x.id === t.topicId && x.status === "not_started" ? { ...x, status: "learning" as const } : x)) })) }));
    await saveSubjects(exam.id, subjects);
  }
}
export const moveTask = (id: string, date: string) => updateDoc(taskRef(id), { date, status: "pending" });
export const deleteTask = async (t: Task) => { const b = writeBatch(db); b.delete(taskRef(t.id)); b.delete(doc(db, `users/${me()}/studySessions/${t.id}`)); await b.commit(); };
export const addCustomTask = (examId: string, date: string, title: string, minutes: number) =>
  setDoc(taskRef(uid()), { examId, date, kind: "custom", title: title.trim().slice(0, 160), minutes: Math.max(5, Math.min(600, Math.round(minutes))), status: "pending" });

/* ---------- Study materials (text only; the original file is not stored) ---------- */
export async function saveDocument(input: { name: string; size: number; kind: "pdf" | "txt" | "docx" | "xlsx"; examId: string; pages: string[]; headings: Heading[] }) {
  const id = uid(); const base = `users/${me()}/documents/${id}`;
  const groups = groupPages(input.pages);
  const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = [
    (b) => b.set(doc(db, base), { name: input.name.slice(0, 200), size: input.size, pages: input.pages.length, kind: input.kind, examId: input.examId, headings: input.headings, createdAt: Date.now() }),
    ...groups.map((g) => (b: ReturnType<typeof writeBatch>) => b.set(doc(db, `${base}/pages/g${String(g.from).padStart(5, "0")}`), g)),
  ];
  await commitChunks(ops);
  return id;
}
export async function loadDocumentPages(id: string): Promise<string[]> {
  const rows = (await getDocs(collection(db, `users/${me()}/documents/${id}/pages`))).docs.map((d) => d.data() as { from: number; pages: string[] }).sort((a, b) => a.from - b.from);
  return rows.flatMap((r) => r.pages);
}
async function deleteDocPages(docId: string, uidv = me()) {
  for (const d of (await getDocs(collection(db, `users/${uidv}/documents/${docId}/pages`))).docs) await deleteDoc(d.ref);
}
export async function deleteDocument(id: string) { await deleteDocPages(id); await deleteDoc(doc(db, `users/${me()}/documents/${id}`)); }
export async function exportAll() {
  const uid = me();
  const out: Record<string, unknown> = { exportedAt: new Date().toISOString(), account: { uid, email: auth.currentUser?.email } };
  for (const c of COLLECTIONS) out[c] = (await getDocs(collection(db, `users/${uid}/${c}`))).docs.map((d) => ({ id: d.id, ...d.data() }));
  out.note = "Extracted page text of uploaded documents is not included in this file; only document details.";
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "nova-ai-export.json" });
  a.click(); URL.revokeObjectURL(a.href);
}

export async function deleteAccount(password: string) {
  const user = auth.currentUser; if (!user?.email) throw new Error("Not signed in");
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  for (const c of COLLECTIONS) for (const d of (await getDocs(collection(db, `users/${user.uid}/${c}`))).docs) { if (c === "documents") await deleteDocPages(d.id, user.uid); await deleteDoc(d.ref); }
  await deleteDoc(doc(db, `users/${user.uid}`));
  await deleteUser(user);
}


/* ---------- Tasks (edit) ---------- */
export const updateTask = (id: string, patch: { title?: string; minutes?: number }) => updateDoc(taskRef(id), {
  ...(patch.title !== undefined && { title: patch.title.trim().slice(0, 160) }), ...(patch.minutes !== undefined && { minutes: Math.max(5, Math.min(600, Math.round(patch.minutes))) }) });

/* ---------- Question bank, practice and mock attempts ---------- */
export type QMeta = { subjectId?: string; chapterId?: string; topicId?: string; subjectName: string; chapterName: string; topicName: string; difficulty: Difficulty; source: QSource; sourceNote?: string };
export async function addQuestions(examId: string, items: { text: string; options: string[]; answer: number; explanation: string }[], m: QMeta) {
  const ops = items.map((it) => (b: ReturnType<typeof writeBatch>) => b.set(doc(db, `users/${me()}/questions/${uid()}`),
    Object.fromEntries(Object.entries({ ...it, ...m, examId, createdAt: Date.now() }).filter(([, v]) => v !== undefined))));
  await commitChunks(ops);
}
export const deleteQuestion = (id: string) => deleteDoc(doc(db, `users/${me()}/questions/${id}`));

/** Saves the attempt, logs its real duration as study time and updates topic mastery in the syllabus. */
export async function saveAttempt(exam: Exam, a: Omit<Attempt, "id">, masteryPct: number) {
  const id = uid(); const uidv = me(); const b = writeBatch(db);
  b.set(doc(db, `users/${uidv}/attempts/${id}`), a);
  b.set(doc(db, `users/${uidv}/studySessions/attempt-${id}`), { startedAt: a.startedAt, seconds: Math.max(1, a.seconds), examId: exam.id, attemptId: id });
  await b.commit();
  const per = new Map<string, { c: number; t: number }>();
  for (const x of a.answers) if (x.topicId) { const g = per.get(x.topicId) ?? { c: 0, t: 0 }; g.t++; if (x.correct) g.c++; per.set(x.topicId, g); }
  if (per.size) await saveSubjects(exam.id, exam.subjects.map((s) => ({ ...s, chapters: s.chapters.map((c) => ({ ...c, topics: c.topics.map((t) => { const g = per.get(t.id); return g ? updateTopicMastery(t, g.c, g.t, masteryPct) : t; }) })) })));
  return id;
}

/* ---------- Formulas and tricks ---------- */
export const saveFormula = (f: Omit<Formula, "id" | "createdAt" | "bookmarked"> & { id?: string; createdAt?: number; bookmarked?: boolean }) => {
  const { id, ...rest } = f;
  return setDoc(doc(db, `users/${me()}/formulas/${id ?? uid()}`), { ...rest, bookmarked: f.bookmarked ?? false, createdAt: f.createdAt ?? Date.now() });
};
export const setBookmark = (id: string, v: boolean) => updateDoc(doc(db, `users/${me()}/formulas/${id}`), { bookmarked: v });
export const deleteFormula = (id: string) => deleteDoc(doc(db, `users/${me()}/formulas/${id}`));
export async function importRules(examId: string, collectionName: string, lines: string[]) {
  const clean = lines.map((l) => l.trim()).filter((l) => l.length > 2).slice(0, 500);
  await commitChunks(clean.map((l, i) => (b: ReturnType<typeof writeBatch>) => b.set(doc(db, `users/${me()}/formulas/${uid()}`),
    { examId, kind: "trick", collection: collectionName.slice(0, 80), subjectName: "", chapterName: "", topicName: "", title: `Rule ${i + 1}`, body: l.slice(0, 2000), shortcut: "", example: "", bookmarked: false, createdAt: Date.now() + i })));
  return clean.length;
}

/* ---------- Reminders and notifications ---------- */
export const saveReminder = (r: Omit<Reminder, "id">) => setDoc(doc(db, `users/${me()}/reminders/${uid()}`), Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)));
export const setReminderEnabled = (id: string, enabled: boolean) => updateDoc(doc(db, `users/${me()}/reminders/${id}`), { enabled });
export const deleteReminder = (id: string) => deleteDoc(doc(db, `users/${me()}/reminders/${id}`));
export const createNotification = (id: string, title: string, body: string) => setDoc(doc(db, `users/${me()}/notifications/${id}`), { title, body, read: false, createdAt: Date.now() });

/* ---------- AI lessons (one per topic) ---------- */
export const saveLesson = (l: Omit<Lesson, "id" | "createdAt">) => setDoc(doc(db, `users/${me()}/lessons/${l.topicId}`), { ...l, createdAt: Date.now() });
export const deleteLesson = (topicId: string) => deleteDoc(doc(db, `users/${me()}/lessons/${topicId}`));
/* ---------- Syllabus order ---------- */
export const saveSyllabusOrder = saveSubjects;

export const saveMockSet = (m: Omit<MockSet, "id" | "createdAt">) => setDoc(doc(db, `users/${me()}/mocks/${uid()}`), { ...m, createdAt: Date.now() });
export const deleteMockSet = (id: string) => deleteDoc(doc(db, `users/${me()}/mocks/${id}`));
export const addRevisionTask = (examId: string, date: string, topicId: string, title: string) =>
  setDoc(taskRef(uid()), { examId, date, kind: "revision", title: title.slice(0, 160), minutes: 15, topicId, status: "pending" });
export const setTopicStatus = (exam: Exam, topicId: string, status: "not_started" | "learning" | "practising" | "mastered") =>
  saveSubjects(exam.id, exam.subjects.map((s) => ({ ...s, chapters: s.chapters.map((c) => ({ ...c, topics: c.topics.map((t) => (t.id === topicId ? { ...t, status } : t)) })) })));

/* ---------- AI conversations (the API key is never stored here) ---------- */
export const saveConversation = (c: Omit<Conversation, "id"> & { id?: string }) => {
  const { id, ...rest } = c; const msgs = rest.messages.slice(-80).map((m) => ({ role: m.role, text: m.text.slice(0, 8000), ...(m.sources?.length && { sources: m.sources }) }));
  return setDoc(doc(db, `users/${me()}/conversations/${id ?? uid()}`), { ...rest, messages: msgs, title: rest.title.slice(0, 80) });
};
export const deleteConversation = (id: string) => deleteDoc(doc(db, `users/${me()}/conversations/${id}`));
export const newConversationId = () => uid();
