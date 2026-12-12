import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';

export function PolyDrugLogo({ size = 38, showText = true, subtitle = 'PLGA Release Analytics' }) {
  return (
    <div className="flex items-center gap-3">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_0_12px_rgba(34,211,238,0.4)]"
      >
        <defs>
          <linearGradient id="pdHexGrad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="50%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        <polygon
          points="32,6 54,19 54,45 32,58 10,45 10,19"
          stroke="url(#pdHexGrad)"
          strokeWidth="3"
          fill="rgba(11, 21, 40, 0.8)"
        />
        <line x1="32" y1="18" x2="44" y2="26" stroke="#22D3EE" strokeWidth="2.2" />
        <line x1="44" y1="26" x2="39" y2="41" stroke="#3B82F6" strokeWidth="2.2" />
        <line x1="39" y1="41" x2="22" y2="39" stroke="#8B5CF6" strokeWidth="2.2" />
        <line x1="22" y1="39" x2="20" y2="25" stroke="#22D3EE" strokeWidth="2.2" />
        <line x1="20" y1="25" x2="32" y2="18" stroke="#3B82F6" strokeWidth="2.2" />
        <circle cx="32" cy="18" r="4" fill="#22D3EE" />
        <circle cx="44" cy="26" r="3.6" fill="#3B82F6" />
        <circle cx="39" cy="41" r="4" fill="#A855F7" />
        <circle cx="22" cy="39" r="3.5" fill="#8B5CF6" />
        <circle cx="20" cy="25" r="3.5" fill="#06B6D4" />
        <circle cx="32" cy="31" r="3.2" fill="#F8FAFC" />
      </svg>
      {showText && (
        <div>
          <div className="text-base font-bold tracking-tight text-white leading-none">
            PolyDrug <span className="text-cyan-300">AI</span>
          </div>
          {subtitle && <div className="text-[11px] text-slate-400 mt-1">{subtitle}</div>}
        </div>
      )}
    </div>
  );
}

export function GlassCard({ children, className = '' }) {
  return <div className={`pd-glass rounded-2xl ${className}`}>{children}</div>;
}

export function GradientButton({ children, className = '', type = 'button', ...props }) {
  return (
    <button
      type={type}
      className={`pd-gradient-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white font-semibold text-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'cyan' }) {
  const accentStyles =
    accent === 'violet'
      ? 'bg-violet-500/15 border-violet-400/35 text-violet-300'
      : accent === 'emerald'
      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
      : 'bg-cyan-500/15 border-cyan-400/35 text-cyan-300';

  return (
    <GlassCard className="p-5 flex items-start justify-between gap-3">
      <div>
        <div className="text-xs font-medium text-slate-400">{title}</div>
        <div className="text-2xl font-bold text-white mt-1.5 tabular-nums">{value}</div>
        {subtitle && <div className="text-xs text-cyan-300/90 mt-1">{subtitle}</div>}
      </div>
      {Icon && (
        <div className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${accentStyles}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </GlassCard>
  );
}

export function SegmentedTabs({ tabs, activeTab, onChange }) {
  return (
    <div className="inline-flex p-1 rounded-xl bg-[#070F20] border border-slate-800 gap-1">
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              isActive
                ? 'pd-gradient-btn text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function AccordionSection({ title, icon: Icon, defaultOpen = true, badge, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <GlassCard className="overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-800/30 transition cursor-pointer"
      >
        <div className="flex items-center gap-3">
          {Icon && (
            <div className="h-8 w-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-300">
              <Icon className="w-4 h-4" />
            </div>
          )}
          <div>
            <div className="text-sm font-semibold text-white">{title}</div>
            {badge && <div className="text-[11px] text-slate-400">{badge}</div>}
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-cyan-300" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        )}
      </button>
      {open && <div className="px-5 pb-5 pt-2 border-t border-slate-800/70">{children}</div>}
    </GlassCard>
  );
}

export function DomainAlert({ title = 'Scientific Domain Notice', items = [], children }) {
  return (
    <div className="rounded-2xl bg-amber-950/35 border border-amber-500/35 p-4 flex items-start gap-3 text-xs">
      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
      <div className="space-y-1 text-amber-100/90">
        <div className="font-semibold text-amber-300">{title}</div>
        {children}
        {items.length > 0 && (
          <ul className="list-disc pl-4 space-y-0.5">
            {items.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function MicroparticleVisual() {
  return (
    <svg viewBox="0 0 180 180" className="w-36 h-36 shrink-0 drop-shadow-[0_0_24px_rgba(139,92,246,0.4)]">
      <defs>
        <radialGradient id="plgaShell" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="rgba(34,211,238,0.45)" />
          <stop offset="55%" stopColor="rgba(59,130,246,0.22)" />
          <stop offset="100%" stopColor="rgba(139,92,246,0.55)" />
        </radialGradient>
        <radialGradient id="drugCore" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="60%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#4C1D95" />
        </radialGradient>
      </defs>
      <circle cx="90" cy="90" r="76" fill="url(#plgaShell)" stroke="#22D3EE" strokeOpacity="0.45" strokeWidth="1.5" />
      <circle cx="90" cy="90" r="62" fill="none" stroke="#8B5CF6" strokeOpacity="0.35" strokeDasharray="4 4" />
      {[
        [72, 68, 12], [105, 64, 11], [90, 90, 14], [66, 102, 11],
        [112, 98, 12], [88, 118, 10], [116, 78, 8], [62, 82, 8]
      ].map(([cx, cy, r], i) => (
        <circle key={i} cx={cx} cy={cy} r={r} fill="url(#drugCore)" opacity="0.9" />
      ))}
    </svg>
  );
}
