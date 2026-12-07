import { motion } from "framer-motion";
import clsx from "clsx";
import type { ReactNode } from "react";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx("glass p-5", className)}>{children}</div>;
}

export function Ring({ value, size = 96, stroke = 9, color = "var(--cyan)", label }: {
  value: number; size?: number; stroke?: number; color?: string; label?: ReactNode;
}) {
  const v = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}
      role="img" aria-label={`${Math.round(v)} percent`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - v / 100) }}
          transition={{ duration: 1, ease: "easeOut" }} style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center text-sm font-bold">{label ?? `${Math.round(v)}%`}</div>
    </div>
  );
}

export function StatCard({ icon, label, value, hint }: { icon: ReactNode; label: string; value: ReactNode; hint?: string }) {
  return (
    <Card className="glass-hover flex items-center gap-4 !p-4">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line text-cyan">{icon}</div>
      <div className="min-w-0">
        <div className="text-xs text-muted">{label}</div>
        <div className="truncate text-2xl font-bold leading-tight">{value}</div>
        {hint && <div className="text-xs text-muted">{hint}</div>}
      </div>
    </Card>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line p-5 text-center">
      <div className="text-sm font-semibold">{title}</div>
      {children && <div className="mt-1 text-xs text-muted">{children}</div>}
    </div>
  );
}

export function NovaOrb({ size = 56 }: { size?: number }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-hidden>
      <div className="absolute inset-0 rounded-full" style={{
        background: "conic-gradient(from 0deg, var(--cyan), var(--violet), var(--blue), var(--cyan))",
        animation: "spin-slow 9s linear infinite", filter: "blur(.5px)" }} />
      <div className="absolute inset-[3px] rounded-full bg-solid" />
      <div className="absolute inset-[22%] rounded-full" style={{
        background: "radial-gradient(circle at 35% 30%, #fff, var(--cyan) 40%, var(--blue))",
        boxShadow: "0 0 22px var(--cyan)", animation: "orb 3.2s ease-in-out infinite" }} />
    </div>
  );
}
