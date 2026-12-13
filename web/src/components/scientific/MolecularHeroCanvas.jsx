import React, { useEffect, useState } from 'react';
import { RotateCw, ZoomIn, ZoomOut } from 'lucide-react';

export default function MolecularHeroCanvas({
  presetName = 'Slow',
  formulationIndex = 264,
  laGaRatio = '75:25',
  polymerMw = 108.0,
  drugMw = 392.47,
  particleSize = 42.0,
}) {
  const [angle, setAngle] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  useEffect(() => {
    if (paused || reducedMotion) return undefined;
    const timer = setInterval(() => {
      setAngle((prev) => (prev + 0.45) % 360);
    }, 40);
    return () => clearInterval(timer);
  }, [paused, reducedMotion]);

  const nodes = [
    { label: 'PLGA Shell', r: 92, offset: 0, color: '#14B8A6', size: 7 },
    { label: 'LA Chain', r: 76, offset: 72, color: '#22D3EE', size: 6 },
    { label: 'GA Link', r: 76, offset: 144, color: '#10B981', size: 6 },
    { label: 'Drug Core', r: 52, offset: 216, color: '#8B5CF6', size: 8 },
    { label: 'Matrix Pore', r: 88, offset: 288, color: '#38BDF8', size: 5.5 },
  ];

  const coords = nodes.map((n) => {
    const rad = ((angle + n.offset) * Math.PI) / 180;
    return {
      ...n,
      cx: 170 + Math.cos(rad) * n.r,
      cy: 170 + Math.sin(rad) * (n.r * 0.86),
    };
  });

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      {/* Volumetric emerald-teal atmospheric halo */}
      <div
        aria-hidden="true"
        className="absolute inset-4 rounded-full bg-radial from-emerald-500/20 via-teal-500/10 to-transparent blur-2xl pointer-events-none"
      />

      <div
        className="relative transition-transform duration-300"
        style={{ transform: `scale(${zoom})` }}
      >
        <svg
          viewBox="0 0 340 340"
          className="w-64 h-64 sm:w-80 sm:h-80 drop-shadow-[0_0_32px_rgba(20,184,166,0.28)]"
          role="img"
          aria-label={`PLGA microparticle and drug release schematic for Formulation #${formulationIndex}`}
        >
          <defs>
            <radialGradient id="heroSphere" cx="42%" cy="34%" r="65%">
              <stop offset="0%" stopColor="rgba(16, 185, 129, 0.24)" />
              <stop offset="55%" stopColor="rgba(13, 148, 136, 0.14)" />
              <stop offset="100%" stopColor="rgba(6, 13, 28, 0.72)" />
            </radialGradient>
            <radialGradient id="coreGlow" cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#5EEAD4" />
              <stop offset="55%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#6D28D9" />
            </radialGradient>
          </defs>

          {/* Outer Spherical Environment */}
          <circle
            cx="170"
            cy="170"
            r="142"
            fill="url(#heroSphere)"
            stroke="rgba(45, 212, 191, 0.35)"
            strokeWidth="1.2"
          />
          <circle
            cx="170"
            cy="170"
            r="116"
            fill="none"
            stroke="rgba(34, 211, 238, 0.22)"
            strokeDasharray="4 6"
          />
          <ellipse
            cx="170"
            cy="170"
            rx="126"
            ry="52"
            fill="none"
            stroke="rgba(139, 92, 246, 0.25)"
            strokeWidth="1"
            transform={`rotate(${angle * 0.25} 170 170)`}
          />

          {/* Bonds between polymer & encapsulated drug nodes */}
          {coords.map((pt, i) => {
            const next = coords[(i + 1) % coords.length];
            return (
              <g key={pt.label}>
                <line
                  x1="170"
                  y1="170"
                  x2={pt.cx}
                  y2={pt.cy}
                  stroke="rgba(45, 212, 191, 0.35)"
                  strokeWidth="1.3"
                />
                <line
                  x1={pt.cx}
                  y1={pt.cy}
                  x2={next.cx}
                  y2={next.cy}
                  stroke="rgba(56, 189, 248, 0.35)"
                  strokeWidth="1.2"
                />
              </g>
            );
          })}

          {/* Central PLGA Microparticle Core */}
          <circle cx="170" cy="170" r="24" fill="url(#coreGlow)" opacity="0.92" />
          <circle cx="170" cy="170" r="32" fill="none" stroke="#2DD4BF" strokeOpacity="0.45" />

          {/* Orbital Polymer / Drug Nodes */}
          {coords.map((pt) => (
            <g key={pt.label}>
              <circle cx={pt.cx} cy={pt.cy} r={pt.size} fill={pt.color} />
              <circle cx={pt.cx} cy={pt.cy} r={pt.size + 4} fill="none" stroke={pt.color} strokeOpacity="0.35" />
            </g>
          ))}
        </svg>
      </div>

      {/* Live Formulation Telemetry Pill + Controls */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[11px]">
        <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-semibold tabular-nums">
          {presetName} (#{formulationIndex}) • PLGA {laGaRatio} • {Number(polymerMw).toFixed(1)} kDa
        </span>
        <span className="px-2.5 py-1 rounded-full bg-[#070F20]/90 border border-slate-700/80 text-slate-300 tabular-nums">
          Drug MW {Number(drugMw).toFixed(1)} g/mol • {Number(particleSize).toFixed(1)} µm
        </span>
        <div className="inline-flex items-center gap-1 bg-[#070F20]/90 border border-slate-700/80 rounded-full px-1.5 py-0.5">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Resume rotation' : 'Pause rotation'}
            className="p-1 text-slate-300 hover:text-cyan-300 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => (z >= 1.2 ? 1.0 : 1.2))}
            aria-label={zoom > 1 ? 'Zoom out visualization' : 'Zoom in visualization'}
            className="p-1 text-slate-300 hover:text-cyan-300 cursor-pointer"
          >
            {zoom > 1 ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
