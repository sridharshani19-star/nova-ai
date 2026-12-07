import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { collection, doc, limit, onSnapshot, orderBy, query, setDoc } from "firebase/firestore";
import { auth, db, isConfigured } from "./firebase.ts";
import type { Exam } from "./lib/model.ts";
import type { PlanSettings, Task } from "./lib/planner.ts";
import type { Heading } from "./lib/pdfText.ts";
import type { Attempt, MockSet, Question } from "./lib/quiz.ts";
import type { Formula } from "./lib/content.ts";
import type { Conversation, Lesson } from "./lib/content.ts";
import type { NotifyPrefs, Reminder } from "./lib/reminders.ts";

export type Profile = { displayName: string; theme: "dark" | "light"; language: "en" | "ta"; dailyTargetMin: number;
  masteryPct: number; previousShare: number; activeExamId: string | null; notify?: NotifyPrefs };
export type Note = { id: string; title: string; body?: string; read: boolean; createdAt: number };
export type StudySession = { id: string; startedAt: number; seconds: number };

export type DocMeta = { id: string; name: string; size: number; pages: number; kind: "pdf" | "txt" | "docx" | "xlsx"; examId: string; headings: Heading[]; createdAt: number };
type Ctx = { lessons: Lesson[]; conversations: Conversation[]; mocks: MockSet[]; questions: Question[]; attempts: Attempt[]; formulas: Formula[]; reminders: Reminder[]; tasks: Task[]; docs: DocMeta[]; plans: Record<string, PlanSettings>; user: User | null; profile: Profile | null; exams: Exam[]; notes: Note[]; sessions: StudySession[]; ready: boolean; activeExam: Exam | null };
const C = createContext<Ctx>({ lessons: [], conversations: [], mocks: [], questions: [], attempts: [], formulas: [], reminders: [], tasks: [], docs: [], plans: {}, user: null, profile: null, exams: [], notes: [], sessions: [], ready: false, activeExam: null });
export const useApp = () => useContext(C);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isConfigured);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const [exams, setExams] = useState<Exam[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [docs, setDocs] = useState<DocMeta[]>([]);
  const [plans, setPlans] = useState<Record<string, PlanSettings>>({});
  const [questions, setQuestions] = useState<Question[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [formulas, setFormulas] = useState<Formula[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [mocks, setMocks] = useState<MockSet[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]); const [lessons, setLessons] = useState<Lesson[]>([]);

  useEffect(() => isConfigured ? onAuthStateChanged(auth, (u) => { setUser(u); setAuthReady(true); }) : undefined, []);

  useEffect(() => {
    setProfile(null); setProfileReady(false); setExams([]); setNotes([]); setSessions([]); setTasks([]); setDocs([]); setPlans({}); setQuestions([]); setAttempts([]); setFormulas([]); setReminders([]); setMocks([]); setConversations([]); setLessons([]);
    if (!user) return;
    const base = `users/${user.uid}`;
    const subs = [
      onSnapshot(doc(db, base), (s) => { setProfile((s.data() as Profile) ?? null); setProfileReady(true); }, () => setProfileReady(true)),
      onSnapshot(collection(db, `${base}/exams`), (s) => setExams(s.docs.map((d) => ({ ...(d.data() as Omit<Exam, "id">), id: d.id })).sort((a, b) => b.createdAt - a.createdAt))),
      onSnapshot(query(collection(db, `${base}/notifications`), orderBy("createdAt", "desc"), limit(30)), (s) => setNotes(s.docs.map((d) => ({ ...(d.data() as Omit<Note, "id">), id: d.id })))),
      onSnapshot(query(collection(db, `${base}/studySessions`), orderBy("startedAt", "desc"), limit(1000)), (s) => setSessions(s.docs.map((d) => ({ ...(d.data() as Omit<StudySession, "id">), id: d.id })))),
      onSnapshot(collection(db, `${base}/tasks`), (s) => setTasks(s.docs.map((d) => ({ ...(d.data() as Omit<Task, "id">), id: d.id })))),
      onSnapshot(collection(db, `${base}/documents`), (s) => setDocs(s.docs.map((d) => ({ ...(d.data() as Omit<DocMeta, "id">), id: d.id })).sort((a, b) => b.createdAt - a.createdAt))),
      onSnapshot(collection(db, `${base}/plans`), (s) => setPlans(Object.fromEntries(s.docs.map((d) => [d.id, d.data() as PlanSettings])))),
      onSnapshot(collection(db, `${base}/questions`), (s) => setQuestions(s.docs.map((d) => ({ ...(d.data() as Omit<Question, "id">), id: d.id })))),
      onSnapshot(query(collection(db, `${base}/attempts`), orderBy("startedAt", "desc"), limit(300)), (s) => setAttempts(s.docs.map((d) => ({ ...(d.data() as Omit<Attempt, "id">), id: d.id })))),
      onSnapshot(collection(db, `${base}/formulas`), (s) => setFormulas(s.docs.map((d) => ({ ...(d.data() as Omit<Formula, "id">), id: d.id })).sort((a, b) => b.createdAt - a.createdAt))),
      onSnapshot(collection(db, `${base}/reminders`), (s) => setReminders(s.docs.map((d) => ({ ...(d.data() as Omit<Reminder, "id">), id: d.id })))),
      onSnapshot(collection(db, `${base}/mocks`), (s) => setMocks(s.docs.map((d) => ({ ...(d.data() as Omit<MockSet, "id">), id: d.id })).sort((a, b) => b.createdAt - a.createdAt))),
      onSnapshot(collection(db, `${base}/lessons`), (s) => setLessons(s.docs.map((d) => ({ ...(d.data() as Omit<Lesson, "id">), id: d.id })))),
      onSnapshot(collection(db, `${base}/conversations`), (s) => setConversations(s.docs.map((d) => ({ ...(d.data() as Omit<Conversation, "id">), id: d.id })).sort((a, b) => b.updatedAt - a.updatedAt))),
    ];
    return () => subs.forEach((u) => u());
  }, [user?.uid]);

  useEffect(() => { document.documentElement.dataset.theme = profile?.theme ?? localStorage.getItem("nova_theme") ?? "dark"; if (profile) localStorage.setItem("nova_theme", profile.theme); }, [profile?.theme]);

  const activeExam = useMemo(() => {
    const live = exams.filter((e) => e.status === "active");
    return live.find((e) => e.id === profile?.activeExamId) ?? live[live.length - 1] ?? null;
  }, [exams, profile?.activeExamId]);

  // Self-heal: if sign-up was interrupted before the profile document was written, create a default one.
  useEffect(() => {
    if (!user || !profileReady || profile) return;
    const t = setTimeout(() => setDoc(doc(db, `users/${user.uid}`), { displayName: user.displayName ?? user.email?.split("@")[0] ?? "Student", theme: "dark", language: "en",
      dailyTargetMin: 120, masteryPct: 80, previousShare: 50, activeExamId: null } satisfies Profile).catch(() => {}), 2500);
    return () => clearTimeout(t);
  }, [user, profileReady, profile]);

  const ready = authReady && (!user || (profileReady && !!profile));
  return <C.Provider value={{ lessons, conversations, mocks, questions, attempts, formulas, reminders, tasks, docs, plans, user, profile, exams, notes, sessions, ready, activeExam }}>{children}</C.Provider>;
}
