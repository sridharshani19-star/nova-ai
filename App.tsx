import { Navigate, Route, Routes } from "react-router-dom";
import { isConfigured } from "./firebase.ts";
import { useApp } from "./store.tsx";
import Shell from "./components/Shell.tsx";
import { NovaOrb } from "./components/ui.tsx";
import Auth from "./pages/Auth.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import Exams from "./pages/Exams.tsx";
import ExamDetail from "./pages/ExamDetail.tsx";
import Settings from "./pages/Settings.tsx";
import Materials from "./pages/Materials.tsx";
import Planner from "./pages/Planner.tsx";
import Calendar from "./pages/Calendar.tsx";
import Practice from "./pages/Practice.tsx";
import Mocks from "./pages/Mocks.tsx";
import Revision from "./pages/Revision.tsx";
import Classroom from "./pages/Classroom.tsx";
import Formulas from "./pages/Formulas.tsx";
import Reminders from "./pages/Reminders.tsx";
import Habits from "./pages/Habits.tsx";
import Analytics from "./pages/Analytics.tsx";
import YearlyCalendar from "./pages/YearlyCalendar.tsx";
import Assistant from "./pages/Assistant.tsx";
import Planned from "./pages/Planned.tsx";

function Setup() {
  return (
    <main className="grid min-h-screen place-items-center p-4"><div className="glass max-w-lg space-y-3 p-7">
      <h1 className="text-xl font-bold">Firebase is not configured yet</h1>
      <p className="text-sm text-muted">Open <code>src/firebaseConfig.ts</code> and replace every <code>PASTE_…</code> value with your Firebase web-app config, then commit. See README step 3.</p>
    </div></main>
  );
}

export default function App() {
  const { user, ready } = useApp();
  if (!isConfigured) return <Setup />;
  if (!ready) return <main className="grid min-h-screen place-items-center"><NovaOrb size={64} /></main>;
  if (!user) return <Routes><Route path="/register" element={<Auth mode="register" />} /><Route path="*" element={<Auth mode="login" />} /></Routes>;
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/exams" element={<Exams />} />
        <Route path="/exams/:id" element={<ExamDetail />} />
        <Route path="/materials" element={<Materials />} />
        <Route path="/planner" element={<Planner />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/practice" element={<Practice />} />
        <Route path="/mocks" element={<Mocks />} />
        <Route path="/revision" element={<Revision />} />
        <Route path="/classroom" element={<Classroom />} />
        <Route path="/formulas" element={<Formulas />} />
        <Route path="/reminders" element={<Reminders />} />
        <Route path="/habits" element={<Habits />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/yearly-calendar" element={<YearlyCalendar />} />
        <Route path="/assistant" element={<Assistant />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/:slug" element={<Planned />} />
      </Routes>
    </Shell>
  );
}
