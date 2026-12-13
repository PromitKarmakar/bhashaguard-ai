import type { ReactNode } from "react";

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 border-white/20 border-t-brand-cyan ${className}`}
      aria-label="Loading"
    />
  );
}

export function Badge({
  children,
  tone = "slate",
  className = "",
}: {
  children: ReactNode;
  tone?: "slate" | "blue" | "purple" | "cyan" | "rose" | "emerald" | "amber";
  className?: string;
}) {
  const tones: Record<string, string> = {
    slate: "border-white/10 bg-white/5 text-slate-300",
    blue: "border-brand-blue/30 bg-brand-blue/10 text-brand-blue",
    purple: "border-brand-purple/30 bg-brand-purple/10 text-brand-purple",
    cyan: "border-brand-cyan/30 bg-brand-cyan/10 text-brand-cyan",
    rose: "border-rose-500/30 bg-rose-500/10 text-rose-300",
    emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    amber: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  className = "",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <div className={`max-w-3xl ${className}`}>
      {eyebrow && <p className="section-label">{eyebrow}</p>}
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{title}</h2>
      {description && <p className="mt-3 text-sm leading-6 text-slate-400 sm:text-base">{description}</p>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="panel flex flex-col items-center gap-4 px-6 py-14 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/5 text-brand-cyan">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-6 w-6">
          <path d="M4 5h16v14H4z" strokeLinecap="round" />
          <path d="M4 9h16M9 9v10" strokeLinecap="round" />
        </svg>
      </div>
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <div className="max-w-xl text-sm leading-6 text-slate-400">{description}</div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ConfidenceBar({
  value,
  tone = "blue",
  label,
}: {
  value: number;
  tone?: "blue" | "rose" | "emerald" | "purple";
  label?: string;
}) {
  const tones: Record<string, string> = {
    blue: "from-brand-blue to-brand-cyan",
    rose: "from-rose-500 to-rose-400",
    emerald: "from-emerald-500 to-emerald-400",
    purple: "from-brand-purple to-brand-blue",
  };
  const pct = Math.max(0, Math.min(100, value * 100));
  return (
    <div>
      {label && (
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-slate-400">{label}</span>
          <span className="font-mono text-slate-200">{pct.toFixed(2)}%</span>
        </div>
      )}
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${tones[tone]} transition-all duration-700`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
