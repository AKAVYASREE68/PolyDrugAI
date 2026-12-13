import React from 'react';

export default function ScientificGlassPanel({ children, className = '', accent = 'teal' }) {
  const rimClass =
    accent === 'emerald'
      ? 'border-emerald-400/25'
      : accent === 'violet'
      ? 'border-violet-400/25'
      : 'border-cyan-400/20';

  return <div className={`pd-glass rounded-2xl ${rimClass} ${className}`}>{children}</div>;
}
