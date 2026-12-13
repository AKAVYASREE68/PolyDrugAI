import React from 'react';
import { CheckCircle2, Cpu, Lock } from 'lucide-react';
import ScientificGlassPanel from './ScientificGlassPanel';

export default function ModelIntelligencePanel({
  models = [],
  allowedModels = null,
  selectedModel = 'LightGBM',
  onSelectModel = null,
}) {
  return (
    <ScientificGlassPanel className="p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            7-Model Registry (MODEL_CARD.md Hold-Out)
          </h3>
        </div>
        <span className="text-[11px] text-slate-400">20% split MAE / RMSE</span>
      </div>

      <div className="space-y-1.5">
        {models.map((m) => {
          const isAllowed = !allowedModels || allowedModels.includes(m.name);
          const isSelected = selectedModel === m.name;
          return (
            <button
              key={m.name}
              type="button"
              disabled={!onSelectModel || !isAllowed}
              onClick={() => onSelectModel && isAllowed && onSelectModel(m.name)}
              className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition ${
                isSelected
                  ? 'pd-active-nav text-white'
                  : isAllowed
                  ? 'bg-[#070F20]/80 border-slate-800 hover:border-cyan-500/40 text-slate-200 cursor-pointer'
                  : 'bg-[#070F20]/40 border-slate-800/50 text-slate-500 opacity-70 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {isAllowed ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                )}
                <span className="font-semibold truncate">{m.name}</span>
                {m.is_default && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold">
                    Default
                  </span>
                )}
              </div>
              <div className="tabular-nums text-[11px] text-slate-300 shrink-0">
                MAE {m.test_mae} · RMSE {m.test_rmse}
              </div>
            </button>
          );
        })}
      </div>
    </ScientificGlassPanel>
  );
}
