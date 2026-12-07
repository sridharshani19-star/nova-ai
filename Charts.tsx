import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

const COLORS: Record<string, string> = { mastered: "#34d399", practising: "#22d3ee", learning: "#8b5cf6", not_started: "#64748b" };
const LABEL: Record<string, string> = { mastered: "Mastered", practising: "Practising", learning: "Learning", not_started: "Not started" };

export function MasteryDonut({ counts }: { counts: Record<string, number> }) {
  const data = Object.keys(COLORS).map((k) => ({ key: k, name: LABEL[k], value: counts[k] ?? 0 })).filter((d) => d.value > 0);
  const total = data.reduce((a, b) => a + b.value, 0);
  return (
    <div className="flex items-center gap-4">
      <div className="relative h-36 w-36 shrink-0">
        <ResponsiveContainer><PieChart>
          <Pie data={data} dataKey="value" innerRadius={44} outerRadius={64} paddingAngle={2} stroke="none">{data.map((d) => <Cell key={d.key} fill={COLORS[d.key]} />)}</Pie>
          <Tooltip contentStyle={{ background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" }} />
        </PieChart></ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><div className="text-xl font-bold">{total}</div><div className="text-[10px] text-muted">topics</div></div></div>
      </div>
      <ul className="space-y-1 text-sm">{Object.keys(COLORS).map((k) => (
        <li key={k} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[k] }} /><span className="text-muted">{LABEL[k]}</span><span className="ml-auto pl-3 font-semibold">{counts[k] ?? 0}</span></li>))}</ul>
    </div>
  );
}

import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
const tip = { background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" };
export function HoursBar({ data }: { data: { label: string; hours: number }[] }) {
  return <div className="h-52 w-full"><ResponsiveContainer><BarChart data={data} margin={{ left: -20, right: 4, top: 8 }}>
    <CartesianGrid stroke="var(--border)" vertical={false} /><XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 11 }} interval="preserveStartEnd" /><YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} allowDecimals />
    <Tooltip contentStyle={tip} formatter={(v) => [`${v} h`, "Study"]} /><Bar dataKey="hours" fill="var(--cyan)" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>;
}
export function ScoreLine({ data }: { data: { label: string; pct: number }[] }) {
  return <div className="h-52 w-full"><ResponsiveContainer><LineChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
    <CartesianGrid stroke="var(--border)" vertical={false} /><XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 11 }} /><YAxis domain={[0, 100]} tick={{ fill: "var(--muted)", fontSize: 11 }} />
    <Tooltip contentStyle={tip} formatter={(v) => [`${v}%`, "Score"]} /><Line type="monotone" dataKey="pct" stroke="var(--violet)" strokeWidth={2} dot /></LineChart></ResponsiveContainer></div>;
}
