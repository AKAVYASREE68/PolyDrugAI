import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  Cpu,
  FlaskConical,
  Layers,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useResearch } from '../context/ResearchContext';
import FormulationCarousel from '../components/scientific/FormulationCarousel';
import FormulationPropertyRadar from '../components/scientific/FormulationPropertyRadar';
import ModelIntelligencePanel from '../components/scientific/ModelIntelligencePanel';
import MolecularHeroCanvas from '../components/scientific/MolecularHeroCanvas';
import ScientificGlassPanel from '../components/scientific/ScientificGlassPanel';
import ThemeSelector from '../components/scientific/ThemeSelector';
import { DomainAlert, GradientButton, PolyDrugLogo } from '../components/ui/PolyDrugUI';

function formatStoichiometry(laGa) {
  if (!laGa || laGa <= 0) return 'PLGA';
  const la = Math.round((100 * laGa) / (1 + laGa));
  const ga = 100 - la;
  return `${la}:${ga}`;
}

export default function LandingPage() {
  const { user, effectiveTier, enterGuestMode } = useAuth();
  const { modelsInfo, referenceData, quotaInfo, favorites, toggleFavorite, setDraftFormulation } =
    useResearch();
  const navigate = useNavigate();

  const presets = referenceData?.presets || [];
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);

  useEffect(() => {
    if (selectedPresetIdx >= presets.length && presets.length > 0) {
      setSelectedPresetIdx(0);
    }
  }, [presets.length, selectedPresetIdx]);

  const activePreset = presets[selectedPresetIdx] || null;
  const f = activePreset?.formulation || {
    Drug_MW: 392.47,
    Drug_TPSA: 94.83,
    Number_of_Heteroatoms: 6,
    Drug_LogP: 1.9,
    Polymer_MW: 108.0,
    LA_GA: 3.0,
    Initial_Drug_to_Polymer_Ratio: 0.15,
    Particle_Size: 42.0,
    Drug_Loading_Capacity: 0.1,
    Drug_Encapsulation_Efficiency: 75.0,
    Surfactant_Percent: 0.5,
    KP_k: 0.129,
    KP_n: 0.72,
    Weibull_alpha: 18.5,
    Weibull_beta: 0.88,
  };

  function launchPreset(preset) {
    if (!user) enterGuestMode();
    setDraftFormulation({
      label: `${preset.preset_name} Preset (#${preset.formulation_index})`,
      formulation: preset.formulation,
      timePoints: preset.suggested_time_points,
    });
    navigate('/predict');
  }

  function handleGuestExplore() {
    enterGuestMode();
    if (activePreset) {
      setDraftFormulation({
        label: `${activePreset.preset_name} Preset (#${activePreset.formulation_index})`,
        formulation: activePreset.formulation,
        timePoints: activePreset.suggested_time_points,
      });
    }
    navigate('/predict');
  }

  return (
    <div className="min-h-screen bg-[#030812] text-slate-100 science-grid flex flex-col">
      {/* Top Cinematic Scientific Navigation */}
      <header className="sticky top-0 z-30 border-b border-teal-500/20 bg-[#081124]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-2">
          <Link to="/" className="shrink-0">
            <PolyDrugLogo size={36} subtitle="PLGA Release Analytics" />
          </Link>

          <nav aria-label="Landing Navigation" className="hidden lg:flex items-center gap-1 text-xs">
            <a
              href="#discover"
              className="px-2.5 xl:px-3.5 py-2 rounded-xl pd-active-nav text-white font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5 text-emerald-400" /> Discover
            </a>
            <button
              type="button"
              onClick={() => {
                if (!user) enterGuestMode();
                navigate('/dashboard');
              }}
              className="px-2.5 xl:px-3.5 py-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/40 font-medium cursor-pointer transition whitespace-nowrap"
            >
              Research
            </button>
            <button
              type="button"
              onClick={handleGuestExplore}
              className="px-2.5 xl:px-3.5 py-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/40 font-medium inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
            >
              <FlaskConical className="w-3.5 h-3.5 text-cyan-400" /> New Prediction
            </button>
            <a
              href="#formulations"
              className="px-2.5 xl:px-3.5 py-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/40 font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Star className="w-3.5 h-3.5 text-amber-400" /> Favorites ({favorites.length})
            </a>
          </nav>

          <div className="flex items-center gap-2 text-xs shrink-0">
            <ThemeSelector compact />
            {user ? (
              <Link to="/dashboard">
                <GradientButton className="px-3.5 py-2 text-xs">Open Workspace</GradientButton>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-2.5 py-2 text-slate-300 hover:text-white font-semibold whitespace-nowrap"
                >
                  Sign In
                </Link>
                <Link to="/register">
                  <GradientButton className="px-3.5 py-2 text-xs whitespace-nowrap">Sign Up Free</GradientButton>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="discover" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Hero Headline + Preset Switcher */}
        <section className="text-center space-y-3 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/35 text-emerald-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            AI-Powered PLGA Drug Release Analytics · 212 Engineered Features · 7 Preserved Models
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
            Intelligent{' '}
            <span className="bg-gradient-to-r from-emerald-300 via-cyan-300 to-violet-400 bg-clip-text text-transparent">
              Polymer–Drug Conjugate
            </span>{' '}
            Release Prediction
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Explore harmonized PLGA microparticle formulations from{' '}
            <code className="text-cyan-300">Pharmaceutical-ML-lab</code>, inspect 7-model release kinetics for{' '}
            <code className="text-emerald-300">Time &gt; 1.0 day</code>, and generate research PDF reports.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <GradientButton onClick={handleGuestExplore} className="px-6 py-3 rounded-xl">
              {user ? 'Launch Prediction Wizard' : 'Explore as Guest (2 Free Runs/Day)'}
              <ArrowRight className="w-4 h-4" />
            </GradientButton>
            <Link
              to={user ? '/dashboard' : '/register'}
              className="px-5 py-3 rounded-xl bg-[#0B1528] border border-teal-500/35 hover:border-teal-400 text-white text-sm font-semibold transition"
            >
              {user ? 'Open Research Dashboard' : 'Create Free Researcher Account'}
            </Link>
          </div>
        </section>

        {/* Three-Column Qgen-Inspired Hero Stage */}
        <section className="grid lg:grid-cols-12 gap-5 items-center">
          {/* Left Floating Panel: Drug & Polymer Identity */}
          <div className="lg:col-span-3 space-y-4">
            <ScientificGlassPanel className="p-5 space-y-4" accent="emerald">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  Formulation Identity
                </span>
                <span className="px-2 py-0.5 rounded bg-teal-500/15 text-teal-300 text-[10px] font-semibold">
                  #{activePreset?.formulation_index ?? 264}
                </span>
              </div>

              <div className="space-y-1">
                <div className="text-base font-bold text-white">
                  {activePreset ? `${activePreset.preset_name} Release Preset` : 'PLGA Microparticle'}
                </div>
                <div className="text-xs text-cyan-300">
                  PLGA {formatStoichiometry(f.LA_GA)} · {Number(f.Polymer_MW).toFixed(1)} kDa
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums pt-1">
                <div className="p-2.5 rounded-xl bg-[#070F20] border border-slate-800">
                  <div className="text-slate-400 text-[11px]">Drug MW</div>
                  <div className="font-bold text-white">{Number(f.Drug_MW).toFixed(2)} g/mol</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#070F20] border border-slate-800">
                  <div className="text-slate-400 text-[11px]">Drug LogP</div>
                  <div className="font-bold text-white">{Number(f.Drug_LogP).toFixed(2)}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#070F20] border border-slate-800">
                  <div className="text-slate-400 text-[11px]">TPSA</div>
                  <div className="font-bold text-white">{Number(f.Drug_TPSA).toFixed(1)} Å²</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#070F20] border border-slate-800">
                  <div className="text-slate-400 text-[11px]">Heteroatoms</div>
                  <div className="font-bold text-white">{Number(f.Number_of_Heteroatoms)}</div>
                </div>
              </div>

              {/* Preset Sample Selector */}
              {presets.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] text-slate-400">Inspect Sample Preset:</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {presets.map((p, idx) => (
                      <button
                        key={p.preset_name}
                        type="button"
                        onClick={() => setSelectedPresetIdx(idx)}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                          idx === selectedPresetIdx
                            ? 'pd-active-nav text-white'
                            : 'bg-[#070F20] border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {p.preset_name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </ScientificGlassPanel>

            <ScientificGlassPanel className="p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-cyan-300 font-semibold">
                <Layers className="w-4 h-4 text-emerald-400" /> Verified Dataset Coverage
              </div>
              <div className="grid grid-cols-2 gap-2 tabular-nums">
                <div>
                  <span className="text-slate-400 block text-[11px]">Formulations</span>
                  <span className="text-base font-bold text-white">
                    {referenceData?.summary?.unique_formulations ?? 347}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Points &gt; 1.0d</span>
                  <span className="text-base font-bold text-emerald-300">
                    {referenceData?.summary?.ablation_c_rows_gt_1d ?? 4410}
                  </span>
                </div>
              </div>
            </ScientificGlassPanel>
          </div>

          {/* Center Hero Canvas */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center py-4">
            <MolecularHeroCanvas
              presetName={activePreset?.preset_name || 'Slow'}
              formulationIndex={activePreset?.formulation_index ?? 264}
              laGaRatio={formatStoichiometry(f.LA_GA)}
              polymerMw={f.Polymer_MW}
              drugMw={f.Drug_MW}
              particleSize={f.Particle_Size}
            />
          </div>

          {/* Right Floating Panel: Radar, Physicochemical & Applicability */}
          <div className="lg:col-span-4 space-y-4">
            <ScientificGlassPanel className="p-5 space-y-3" accent="teal">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                  Descriptor Footprint vs Training Bounds
                </span>
                <span className="text-[11px] text-emerald-300 font-medium">
                  Tier: {effectiveTier.toUpperCase()}
                </span>
              </div>

              <FormulationPropertyRadar formulation={f} bounds={referenceData?.bounds} />

              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs tabular-nums border-t border-slate-800/80 pt-3">
                <div className="flex justify-between">
                  <span className="text-slate-400">Particle Size</span>
                  <span className="text-white font-semibold">{Number(f.Particle_Size).toFixed(1)} µm</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Encap. Eff.</span>
                  <span className="text-white font-semibold">
                    {Number(f.Drug_Encapsulation_Efficiency).toFixed(1)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">KP k / n</span>
                  <span className="text-cyan-300 font-semibold">
                    {Number(f.KP_k).toFixed(3)} / {Number(f.KP_n).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Weibull α / β</span>
                  <span className="text-cyan-300 font-semibold">
                    {Number(f.Weibull_alpha).toFixed(1)} / {Number(f.Weibull_beta).toFixed(2)}
                  </span>
                </div>
              </div>
            </ScientificGlassPanel>

            <ScientificGlassPanel className="p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <Cpu className="w-4 h-4 text-teal-400" />
                  7-Model Availability
                </span>
                <span className="text-emerald-300 font-semibold">
                  Default: {modelsInfo?.default_model || 'LightGBM'}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Applicability Domain</span>
                <span className="text-cyan-300">PLGA LA:GA 1.0–5.67 · Time &gt; 1.0d</span>
              </div>
              {quotaInfo && (
                <div className="flex items-center justify-between text-slate-400">
                  <span>Daily Allowance ({quotaInfo.tier})</span>
                  <span className="text-emerald-300 font-semibold tabular-nums">
                    {quotaInfo.daily_predictions_remaining} / {quotaInfo.daily_prediction_limit} left
                  </span>
                </div>
              )}
            </ScientificGlassPanel>
          </div>
        </section>

        {/* Bottom Panel: Formulation Carousel & Model Intelligence */}
        <section id="formulations" className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7">
            <FormulationCarousel
              presets={presets}
              favorites={favorites}
              onSelectPreset={launchPreset}
              onToggleFavorite={toggleFavorite}
            />
          </div>
          <div className="lg:col-span-5">
            <ModelIntelligencePanel
              models={modelsInfo?.models || []}
              allowedModels={quotaInfo?.allowed_models || null}
              selectedModel={modelsInfo?.default_model || 'LightGBM'}
            />
          </div>
        </section>

        <DomainAlert title="Scientific Scope, Validation & Upstream Attribution">
          <p>
            Models strictly predict cumulative in-vitro drug release fraction from PLGA microparticles (LA:GA 1.0–5.67) at{' '}
            <code className="text-cyan-300">Time &gt; 1.0 day</code>. Reported MAE/RMSE metrics reflect the frozen 20% formulation hold-out split in upstream{' '}
            <code className="text-cyan-300">MODEL_CARD.md</code> and do not establish clinical efficacy. Original models and{' '}
            <code className="text-cyan-300">standardized_df.pkl</code> are preserved unmodified from{' '}
            <code className="text-cyan-300 break-all">
              Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI
            </code>{' '}
            (commit <code className="text-cyan-300">e04529e</code>; upstream repo has no LICENSE file).
          </p>
        </DomainAlert>
      </main>
    </div>
  );
}
