import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Bell, Bot, Menu, Moon, Search, Sun, X } from "lucide-react";
import clsx from "clsx";
import { NAV } from "../lib/nav.ts";
import { NovaOrb } from "./ui.tsx";
import ReminderEngine from "./ReminderEngine.tsx";
import { useApp } from "../store.tsx";
import { logout, markNotesRead, setActiveExam, updateSettings } from "../lib/actions.ts";
import { searchExams } from "../lib/model.ts";

export default function Shell({ children }: { children: ReactNode }) {
  const { user, profile, exams, notes, activeExam } = useApp();
  const nav = useNavigate(); const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [term, setTerm] = useState("");
  const hits = useMemo(() => searchExams(exams, term), [exams, term]);
  const unread = notes.filter((n) => !n.read);
  const active = exams.filter((e) => e.status === "active");
  const theme = profile?.theme ?? "dark";
  const name = profile?.displayName ?? user?.displayName ?? "Student";
  useEffect(() => setOpen(false), [loc.pathname]);

  const links = (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-3" aria-label="Main">
      {NAV.map((n) => (
        <NavLink key={n.slug} to={n.href} className={({ isActive }) => clsx("flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition",
          isActive ? "bg-cyan/15 text-cyan shadow-[inset_0_0_0_1px_var(--border-strong)]" : "text-muted hover:bg-cyan/5 hover:text-ink")}>
          <n.icon size={17} /><span className="flex-1">{n.label}</span>
          {!n.built && <span className="chip !px-1.5 !py-0 text-[10px]">Setup</span>}
        </NavLink>
      ))}
    </nav>
  );
  const brand = (
    <Link to="/dashboard" className="flex items-center gap-3 px-5 py-5"><NovaOrb size={34} />
      <div><div className="text-lg font-extrabold tracking-wide">NOVA <span className="text-cyan">AI</span></div>
        <div className="text-[10px] uppercase tracking-widest text-muted">Learning command centre</div></div></Link>
  );

  return (
    <div className="flex min-h-screen">
      <aside className="glass sticky top-0 hidden h-screen w-64 shrink-0 flex-col !rounded-none border-y-0 border-l-0 lg:flex">{brand}{links}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal>
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="glass absolute left-0 top-0 flex h-full w-72 flex-col !rounded-none !bg-solid">
            <button className="absolute right-3 top-3 text-muted" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>{brand}{links}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass sticky top-0 z-30 flex items-center gap-2 !rounded-none border-x-0 border-t-0 px-3 py-3 sm:gap-3 sm:px-4">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
          <div className="relative min-w-0 max-w-md flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input !pl-9" placeholder="Search exams, subjects, topics…" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search" />
            {hits.length > 0 && (
              <ul className="glass absolute left-0 right-0 top-12 z-50 max-h-80 overflow-auto !bg-solid p-1">
                {hits.map((h, i) => (
                  <li key={i}><button className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-cyan/10"
                    onClick={() => { setTerm(""); nav(`/exams/${h.examId}`); }}><span className="truncate">{h.label}</span><span className="chip">{h.type}</span></button></li>
                ))}
              </ul>
            )}
          </div>
          {active.length > 0 && (
            <select className="input !w-auto max-w-[6.5rem] shrink-0 truncate sm:max-w-[11rem]" value={activeExam?.id ?? ""} aria-label="Active examination" onChange={(e) => setActiveExam(e.target.value)}>
              {active.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          )}
          <Link to="/assistant" className="btn hidden sm:inline-flex" aria-label="AI Assistant"><Bot size={16} /> NOVA</Link>
          <button className="btn !px-2.5" onClick={() => updateSettings({ theme: theme === "dark" ? "light" : "dark" })} aria-label="Toggle theme">{theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}</button>
          <div className="relative">
            <button className="btn relative !px-2.5" onClick={() => setShowNotes((s) => !s)} aria-label="Notifications"><Bell size={16} />
              {unread.length > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-bad px-1 text-[10px] font-bold text-white">{unread.length}</span>}</button>
            {showNotes && (
              <div className="glass absolute right-0 top-12 z-50 w-72 max-w-[85vw] !bg-solid p-3">
                <div className="mb-2 flex items-center justify-between text-sm font-semibold">Notifications
                  {unread.length > 0 && <button className="text-xs text-cyan" onClick={() => markNotesRead(unread.map((n) => n.id))}>Mark all read</button>}</div>
                {notes.length === 0 ? <div className="text-xs text-muted">Nothing yet. Reminders and revision alerts will appear here.</div>
                  : <ul className="max-h-72 space-y-2 overflow-auto">{notes.map((n) => (
                    <li key={n.id} className={clsx("rounded-lg border border-line p-2 text-sm", !n.read && "border-cyan/50")}><div className="font-medium">{n.title}</div>{n.body && <div className="text-xs text-muted">{n.body}</div>}</li>))}</ul>}
              </div>
            )}
          </div>
          <div className="group relative">
            <button className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-cyan to-royal text-sm font-bold text-[#031018]" aria-label="Profile menu">{name.slice(0, 1).toUpperCase()}</button>
            <div className="glass invisible absolute right-0 top-10 z-50 w-56 !bg-solid p-2 text-sm opacity-0 transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <div className="px-2 py-1"><div className="font-semibold">{name}</div><div className="truncate text-xs text-muted">{user?.email}</div></div>
              <Link to="/settings" className="block rounded-lg px-2 py-1.5 hover:bg-cyan/10">Settings</Link>
              <button onClick={() => logout()} className="block w-full rounded-lg px-2 py-1.5 text-left hover:bg-cyan/10">Sign out</button>
            </div>
          </div>
        </header>
        <ReminderEngine />
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
