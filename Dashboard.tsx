import { Link } from "react-router-dom";
import { useMemo } from "react";
import { ArrowRight, BookOpenCheck, CalendarDays, Clock, Flame, Sparkles, Target } from "lucide-react";
import { useApp } from "../store.tsx";
import { Card, Empty, NovaOrb, Ring, StatCard } from "../components/ui.tsx";
import { MasteryDonut } from "../components/Charts.tsx";
import { TaskRow, KIND_STYLE } from "../components/TaskRow.tsx";
import { addDays } from "../lib/planner.ts";
import { reminderFiresOn } from "../lib/reminders.ts";
import { groupAccuracy, hoursByDay, productivity, weakAreas } from "../lib/stats.ts";
import { countTopics, dayKey, daysUntil, nextTopic, statusCounts, streak } from "../lib/model.ts";

const hrs = (s: number) => (s >= 3600 ? `${(s / 3600).toFixed(1)} h` : `${Math.round(s / 60)} min`);

export default function Dashboard() {
  const { profile, activeExam: exam, sessions, tasks, attempts, reminders } = useApp();
  const d = useMemo(() => {
    const subjects = exam?.subjects ?? [];
    const counts = statusCounts(subjects), total = countTopics(subjects);
    const days = new Set(sessions.map((s) => dayKey(new Date(s.startedAt))));
    const today = dayKey(new Date());
    return { counts, total, mastered: counts.mastered, next: nextTopic(subjects), streak: streak(days),
      totalSeconds: sessions.reduce((a, s) => a + s.seconds, 0), todaySeconds: sessions.filter((s) => dayKey(new Date(s.startedAt)) === today).reduce((a, s) => a + s.seconds, 0),
      daysLeft: daysUntil(exam?.examDate ?? null) };
  }, [exam, sessions]);

  const plan = useMemo(() => {
    const today = dayKey(new Date()), mine = tasks.filter((t) => exam && t.examId === exam.id), open = mine.filter((t) => t.status !== "done");
    const soon = addDays(today, 7);
    return { today, todays: mine.filter((t) => t.date === today), overdue: open.filter((t) => t.date < today).length,
      revisions: open.filter((t) => t.kind === "revision" && t.date >= today && t.date <= soon).sort((a, b) => a.date.localeCompare(b.date)),
      mock: open.filter((t) => t.kind === "mock" && t.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0] ?? null,
      byDay: new Map(mine.map((t) => [t.date, t.kind] as const)), kinds: mine };
  }, [tasks, exam]);
  const ins = useMemo(() => {
    const a = attempts.filter((x) => exam && x.examId === exam.id), by = hoursByDay(sessions), today = plan.today;
    const sum = (n: number) => Array.from({ length: n }, (_, i) => by.get(addDays(today, -i)) ?? 0).reduce((x, y) => x + y, 0);
    const topics = (exam?.subjects ?? []).flatMap((s) => s.chapters.flatMap((c) => c.topics));
    return { week: sum(7), month: sum(30), subj: groupAccuracy(a, "subject"), weak: weakAreas(a), weakTopics: topics.filter((t) => (t.answered ?? 0) >= 5 && t.mastery < 50),
      rem: Array.from({ length: 7 }, (_, i) => addDays(today, i)).flatMap((day) => reminders.filter((r) => reminderFiresOn(r, day)).map((r) => ({ id: r.id + day, day, r }))).slice(0, 4),
      prod: productivity(plan.todays, d.todaySeconds, profile?.dailyTargetMin ?? 120) };
  }, [attempts, sessions, exam, plan, reminders, d.todaySeconds, profile?.dailyTargetMin]);
  const name = (profile?.displayName ?? "").split(" ")[0];
  const h = new Date().getHours();
  const greet = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const progress = d.total ? (d.mastered / d.total) * 100 : 0;
  const target = profile?.dailyTargetMin ?? 120;
  const lines: string[] = [];
  if (d.daysLeft !== null && d.daysLeft >= 0 && exam) lines.push(`${d.daysLeft} day${d.daysLeft === 1 ? "" : "s"} remaining until ${exam.name}.`);
  if (plan.todays.length) lines.push(`${plan.todays.filter((t) => t.status === "done").length} of ${plan.todays.length} planned tasks done today.`);
  if (plan.overdue) lines.push(`${plan.overdue} task${plan.overdue === 1 ? " is" : "s are"} overdue.`);
  if (!lines.length) lines.push(exam ? "Nothing is scheduled yet. Add topics to your syllabus to get started." : "Create an examination to set up your first learning programme.");

  const tips: { text: string; to?: string }[] = [];
  if (!exam) tips.push({ text: "Create your first examination to begin.", to: "/exams" });
  else {
    if (!exam.examDate) tips.push({ text: "Set your examination date so NOVA can show a countdown and plan backwards.", to: `/exams/${exam.id}` });
    if (d.total === 0) tips.push({ text: "Add subjects, chapters and topics to your syllabus.", to: `/exams/${exam.id}` });
    if (d.total > 0 && exam.examDate && !plan.kinds.length) tips.push({ text: "Your syllabus has topics. Generate a day-by-day study plan.", to: "/planner" });
    if (d.next) tips.push({ text: `Next in your priority order: ${d.next.topic.name} (${d.next.subject}).`, to: `/exams/${exam.id}` });
  }

  const now = new Date();
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const offset = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7;

  return (
    <div className="space-y-5">
      <Card className="flex flex-col gap-5 md:flex-row md:items-center">
        <NovaOrb size={72} />
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{greet}, {name}.</h1>
          <p className="mt-1 text-sm text-muted">{lines.join(" ")}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs"><span className="chip">{exam ? `Active: ${exam.name}` : "No active examination"}</span>{exam?.targetScore != null && <span className="chip">Target {exam.targetScore}</span>}</div>
        </div>
        {d.daysLeft !== null && <div className="text-center md:px-4"><div className="text-4xl font-extrabold text-cyan">{Math.max(0, d.daysLeft)}</div><div className="text-xs text-muted">{d.daysLeft >= 0 ? "days to exam" : "exam date passed"}</div></div>}
        <Link className="btn btn-primary justify-center" to={exam ? `/exams/${exam.id}` : "/exams"}>Continue Learning <ArrowRight size={16} /></Link>
      </Card>
      {d.next && <p className="-mt-2 px-1 text-xs text-muted">Next up by priority: <span className="text-ink">{d.next.topic.name}</span> · {d.next.subject}</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<Ring value={progress} size={40} stroke={5} label={<BookOpenCheck size={14} />} />} label="Overall progress" value={`${Math.round(progress)}%`} hint={`${d.mastered} of ${d.total} topics mastered`} />
        <StatCard icon={<Target size={20} />} label="Daily study target" value={`${Math.round(d.todaySeconds / 60)} / ${target} min`} hint={`${Math.round(Math.min(100, (d.todaySeconds / 60 / target) * 100))}% of today's goal`} />
        <StatCard icon={<Flame size={20} />} label="Study streak" value={`${d.streak} day${d.streak === 1 ? "" : "s"}`} />
        <StatCard icon={<Clock size={20} />} label="Total learning hours" value={hrs(d.totalSeconds)} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard icon={<span className="text-sm font-bold">7d</span>} label="This week" value={`${ins.week.toFixed(1)} h`} hint={`${Math.round(Math.min(100, (ins.week * 60 / (target * 7)) * 100))}% of weekly target`} />
        <StatCard icon={<span className="text-sm font-bold">30d</span>} label="Last 30 days" value={`${ins.month.toFixed(1)} h`} hint={`${Math.round(Math.min(100, (ins.month * 60 / (target * 30)) * 100))}% of monthly target`} />
        <StatCard icon={<Sparkles size={20} />} label="Productivity today" value={ins.prod ? `${ins.prod.pct}%` : "—"} hint={ins.prod ? ins.prod.basis : "Nothing planned or studied yet"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card><h2 className="mb-3 font-semibold">Subject-wise performance</h2>{ins.subj.length ? <ul className="space-y-2 text-sm">{ins.subj.map((x) => <li key={x.name}><div className="mb-1 flex justify-between"><span>{x.name}</span><span>{x.pct}%</span></div><div className="h-1.5 rounded-full bg-line"><div className={`h-1.5 rounded-full ${x.pct < 50 ? "bg-bad" : x.pct < 75 ? "bg-warn" : "bg-good"}`} style={{ width: `${x.pct}%` }} /></div></li>)}</ul> : <Empty title="No test data yet">Accuracy appears after you answer practice or mock questions.</Empty>}</Card>
        <Card><h2 className="mb-3 font-semibold">Topic mastery</h2>{d.total ? <MasteryDonut counts={d.counts} /> : <Empty title="No topics yet">Add topics to your syllabus to track mastery.</Empty>}</Card>
        <Card><h2 className="mb-3 font-semibold">Weak-topic alerts</h2>{ins.weakTopics.length || ins.weak.length ? <ul className="space-y-1.5 text-sm">{ins.weakTopics.slice(0, 5).map((t) => <li key={t.id} className="flex justify-between"><Link className="hover:text-cyan" to={`/practice?topic=${t.id}`}>{t.name}</Link><span className="text-bad">{t.mastery}%</span></li>)}<li className="pt-1 text-xs text-muted">Under 50% over at least 5 questions. <Link className="underline" to="/revision">Revision Centre</Link></li></ul> : <Empty title="No weak topics detected">Flagged when accuracy stays under 50% across at least 5 questions.</Empty>}</Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card><h2 className="mb-3 font-semibold">Today&apos;s timetable</h2>{plan.todays.length ? <ul className="space-y-2">{plan.todays.map((t) => <TaskRow key={t.id} t={t} compact />)}</ul> : <Empty title="Nothing scheduled today">{plan.kinds.length ? "A free day. Enjoy it, or add a task in the planner." : "Create your study plan in the Planner."} <Link className="underline" to="/planner">Open planner</Link></Empty>}</Card>
        <Card>
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><CalendarDays size={16} className="text-cyan" />{now.toLocaleString("en", { month: "long", year: "numeric" })}</h2>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted">
            {["M", "T", "W", "T", "F", "S", "S"].map((x, i) => <div key={i}>{x}</div>)}
            {Array.from({ length: offset }).map((_, i) => <div key={"b" + i} />)}
            {Array.from({ length: dim }, (_, i) => i + 1).map((day) => <div key={day} className={`rounded-md py-1 ${day === now.getDate() ? "bg-cyan/20 font-bold text-cyan" : ""}`}>{day}{plan.byDay.has(dayKey(new Date(now.getFullYear(), now.getMonth(), day))) && <span className={`mx-auto mt-0.5 block h-1 w-1 rounded-full ${KIND_STYLE[plan.byDay.get(dayKey(new Date(now.getFullYear(), now.getMonth(), day)))!].dot}`} />}</div>)}
          </div>
        </Card>
        <Card><h2 className="mb-3 font-semibold">Upcoming</h2>
          <div className="space-y-3 text-sm">
            <div><div className="mb-1 text-xs text-muted">Reminders</div>{ins.rem.length ? <ul className="space-y-1 text-xs">{ins.rem.map((x) => <li key={x.id}>{x.day === plan.today ? "Today" : x.day} {x.r.time} · {x.r.title}</li>)}</ul> : <span className="text-xs text-muted">None in the next 7 days</span>}</div>
            <div><div className="mb-1 text-xs text-muted">Revision due (next 7 days)</div>{plan.revisions.length ? <ul className="space-y-1 text-xs">{plan.revisions.slice(0, 4).map((t) => <li key={t.id}>{t.date === plan.today ? "Today" : t.date} · {t.title.replace("Revise: ", "")}</li>)}{plan.revisions.length > 4 && <li className="text-muted">+{plan.revisions.length - 4} more</li>}</ul> : <span className="text-xs text-muted">Nothing due</span>}</div>
            <div><div className="mb-1 text-xs text-muted">Next mock test</div>{plan.mock ? <span className="text-xs">{plan.mock.date === plan.today ? "Today" : plan.mock.date} · {plan.mock.title}</span> : <span className="text-xs text-muted">No mock test scheduled</span>}</div>
          </div></Card>
      </div>

      <Card>
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Sparkles size={16} className="text-violet" /> Smart suggestions</h2>
        {tips.length ? <ul className="space-y-2 text-sm">{tips.map((s, i) => <li key={i} className="flex items-start gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan" />{s.to ? <Link to={s.to} className="hover:text-cyan">{s.text}</Link> : s.text}</li>)}</ul>
          : <p className="text-sm text-muted">You are on track. Suggestions appear here as your data grows.</p>}
        <p className="mt-3 text-xs text-muted">Rule-based from your own data. Conversational AI recommendations need the AI service, which is not connected.</p>
      </Card>
    </div>
  );
}
