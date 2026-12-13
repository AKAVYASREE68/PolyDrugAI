import React from 'react';
import ScientificGlassPanel from './ScientificGlassPanel';

export default function ScientificMetricCard({
  title,
  value,
  subtitle,
  sourceLabel,
  icon: Icon,
  accent = 'teal',
}) {
  const accentStyles =
    accent === 'violet'
      ? 'bg-violet-500/15 border-violet-400/35 text-violet-300'
      : accent === 'emerald'
      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
      : 'bg-cyan-500/15 border-cyan-400/35 text-cyan-300';

  return (
    <ScientificGlassPanel className="p-5 flex items-start justify-between gap-3" accent={accent}>
      <div className="min-w-0">
        <div className="text-xs font-medium text-slate-400">{title}</div>
        <div className="text-2xl font-bold text-white mt-1.5 tabular-nums truncate">{value}</div>
        {subtitle && <div className="text-xs text-cyan-300 mt-1">{subtitle}</div>}
        {sourceLabel && (
          <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-2">
            {sourceLabel}
          </div>
        )}
      </div>
      {Icon && (
        <div
          className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${accentStyles}`}
        >
          <Icon className="w-5 h-5" />
        </div>
      )}
    </ScientificGlassPanel>
  );
}
