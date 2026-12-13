import React from 'react';
import { ArrowRight, Star } from 'lucide-react';
import ScientificGlassPanel from './ScientificGlassPanel';

function formatRatio(laGa) {
  if (!laGa || laGa <= 0) return 'PLGA';
  const la = Math.round((100 * laGa) / (1 + laGa));
  const ga = 100 - la;
  return `${la}:${ga}`;
}

export default function FormulationCarousel({
  presets = [],
  favorites = [],
  onSelectPreset,
  onToggleFavorite,
}) {
  return (
    <ScientificGlassPanel className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            Verified PLGA Formulation Library (standardized_df.pkl)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Select a converged experimental preset to inspect descriptors or launch cumulative release prediction.
          </p>
        </div>
        <span className="text-[11px] text-emerald-300 font-medium">
          {presets.length} Reference Presets • {favorites.length} Favorited
        </span>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {presets.map((preset) => {
          const f = preset.formulation || {};
          const isFav = favorites.some(
            (fav) => (fav.formulation_index || fav.id) === preset.formulation_index
          );
          return (
            <div
              key={preset.preset_name}
              className="p-4 rounded-xl bg-[#070F20]/90 border border-slate-800 hover:border-teal-400/45 transition flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">
                      {preset.preset_name} Release Preset
                    </div>
                    <div className="text-[11px] text-cyan-300 tabular-nums">
                      Formulation #{preset.formulation_index} · PLGA {formatRatio(f.LA_GA)}
                    </div>
                  </div>
                  {onToggleFavorite && (
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(preset)}
                      aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                      className="p-1.5 rounded-lg bg-[#050B18] border border-slate-700/80 text-slate-400 hover:text-amber-300 cursor-pointer"
                    >
                      <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`} />
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">{preset.description}</p>

                <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] tabular-nums">
                  <div className="p-2 rounded-lg bg-[#050B18] border border-slate-800/90">
                    <div className="text-slate-400">Drug MW</div>
                    <div className="text-white font-semibold">{Number(f.Drug_MW || 0).toFixed(1)}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#050B18] border border-slate-800/90">
                    <div className="text-slate-400">Polymer MW</div>
                    <div className="text-white font-semibold">{Number(f.Polymer_MW || 0).toFixed(1)} kDa</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#050B18] border border-slate-800/90">
                    <div className="text-slate-400">KP k</div>
                    <div className="text-emerald-300 font-semibold">{Number(f.KP_k || 0).toFixed(3)}</div>
                  </div>
                </div>
              </div>

              {onSelectPreset && (
                <button
                  type="button"
                  onClick={() => onSelectPreset(preset)}
                  className="w-full py-2 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/35 text-teal-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  Inspect &amp; Predict <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </ScientificGlassPanel>
  );
}
