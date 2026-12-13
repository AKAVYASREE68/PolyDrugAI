import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const OPTIONS = [
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'system', label: 'System', icon: Monitor },
];

export default function ThemeSelector({ compact = false }) {
  const { preference, setTheme } = useTheme();

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="inline-flex items-center p-1 rounded-xl bg-[#070F20] border border-slate-700/70 gap-0.5"
    >
      {OPTIONS.map(({ id, label, icon: Icon }) => {
        const active = preference === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setTheme(id)}
            aria-label={`Switch theme to ${label}`}
            aria-pressed={active}
            title={`${label} theme`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              active
                ? 'pd-gradient-btn text-white'
                : 'text-slate-400 hover:text-cyan-300'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {!compact && <span className="hidden sm:inline">{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
