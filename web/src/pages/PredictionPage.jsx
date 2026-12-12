import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Beaker, Database, FlaskConical, Play, RotateCcw, Sliders } from 'lucide-react';
import { apiClient } from '../services/api';
import { useResearch } from '../context/ResearchContext';
import { AccordionSection, GlassCard, GradientButton } from '../components/ui/PolyDrugUI';

const DEFAULT_FORM = {
  Drug_MW: 314.469,
  Drug_TPSA: 55.98,
  Number_of_Heteroatoms: 4,
  Drug_LogP: 3.12,
  Polymer_MW: 6.622,
  LA_GA: 1.0,
  Initial_Drug_to_Polymer_Ratio: 0.2,
  Particle_Size: 35.0,
  Drug_Loading_Capacity: 0.1,
  Drug_Encapsulation_Efficiency: 75.0,
  Surfactant_Percent: 0.5,
  KP_k: 0.397073,
  KP_n: 0.75,
  KP_r2: 0.985,
  KP_k_se: 0.03,
  KP_n_se: 0.12,
  Weibull_alpha: 10.747958,
  Weibull_beta: 0.85,
  Weibull_r2: 0.99,
  Weibull_alpha_se: 1.2,
  Weibull_beta_se: 0.15,
};

const ACCORDION_GROUPS = [
  {
    title: 'Drug Properties',
    badge: '4 molecular descriptors',
    icon: Beaker,
    defaultOpen: true,
    fields: [
      { key: 'Drug_MW', label: 'Drug MW (g/mol)' },
      { key: 'Drug_TPSA', label: 'Drug TPSA (Å²)' },
      { key: 'Number_of_Heteroatoms', label: 'Heteroatoms' },
      { key: 'Drug_LogP', label: 'Drug LogP' },
    ],
  },
  {
    title: 'Polymer (PLGA) Properties',
    badge: 'Copolymer molecular weight & LA:GA',
    icon: Database,
    defaultOpen: true,
    fields: [
      { key: 'Polymer_MW', label: 'Polymer MW (kDa)' },
      { key: 'LA_GA', label: 'LA:GA Ratio (1.0–5.67)' },
    ],
  },
  {
    title: 'Formulation Parameters',
    badge: 'Particle size, loading & surfactant',
    icon: Sliders,
    defaultOpen: true,
    fields: [
      { key: 'Initial_Drug_to_Polymer_Ratio', label: 'Drug / Polymer Ratio' },
      { key: 'Particle_Size', label: 'Particle Size (µm)' },
      { key: 'Drug_Loading_Capacity', label: 'Drug Loading (0–1)' },
      { key: 'Drug_Encapsulation_Efficiency', label: 'Encapsulation Eff. (%)' },
      { key: 'Surfactant_Percent', label: 'Surfactant (%)' },
    ],
  },
  {
    title: 'PK & Process Parameters (Korsmeyer–Peppas & Weibull)',
    badge: '10 pre-fitted kinetic inputs',
    icon: Activity,
    defaultOpen: false,
    fields: [
      { key: 'KP_k', label: 'KP k' },
      { key: 'KP_n', label: 'KP n' },
      { key: 'KP_r2', label: 'KP R²' },
      { key: 'KP_k_se', label: 'KP k SE' },
      { key: 'KP_n_se', label: 'KP n SE' },
      { key: 'Weibull_alpha', label: 'Weibull α' },
      { key: 'Weibull_beta', label: 'Weibull β' },
      { key: 'Weibull_r2', label: 'Weibull R²' },
      { key: 'Weibull_alpha_se', label: 'Weibull α SE' },
      { key: 'Weibull_beta_se', label: 'Weibull β SE' },
    ],
  },
];

export default function PredictionPage() {
  const { modelsInfo, referenceData, draftFormulation, recordPrediction } = useResearch();
  const navigate = useNavigate();

  const [title, setTitle] = useState('PLGA Microparticle Release Run');
  const [formulation, setFormulation] = useState(DEFAULT_FORM);
  const [modelName, setModelName] = useState('LightGBM');
  const [overlayModels, setOverlayModels] = useState(['RandomForest', 'CatBoost']);
  const [timeText, setTimeText] = useState('2, 5, 7, 10, 14, 21, 28, 42, 60');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!draftFormulation) return;
    if (draftFormulation.formulation) {
      setFormulation({ ...DEFAULT_FORM, ...draftFormulation.formulation });
      if (draftFormulation.label) setTitle(draftFormulation.label);
      if (draftFormulation.timePoints?.length) {
        setTimeText(draftFormulation.timePoints.join(', '));
      }
    }
    if (draftFormulation.drugOverride) {
      setFormulation((prev) => ({ ...prev, ...draftFormulation.drugOverride }));
    }
    if (draftFormulation.polymerOverride) {
      setFormulation((prev) => ({ ...prev, ...draftFormulation.polymerOverride }));
    }
  }, [draftFormulation]);

  function applyPreset(preset) {
    setTitle(`${preset.preset_name} Preset (#${preset.formulation_index})`);
    setFormulation({ ...preset.formulation });
    if (preset.suggested_time_points?.length) {
      setTimeText(preset.suggested_time_points.join(', '));
    }
  }

  function handleReset() {
    setTitle('PLGA Microparticle Release Run');
    setFormulation(DEFAULT_FORM);
    setModelName('LightGBM');
    setOverlayModels(['RandomForest', 'CatBoost']);
    setTimeText('2, 5, 7, 10, 14, 21, 28, 42, 60');
    setError('');
  }

  function toggleOverlay(name) {
    setOverlayModels((prev) =>
      prev.includes(name) ? prev.filter((m) => m !== name) : [...prev, name]
    );
  }

  async function handlePredict(e) {
    e.preventDefault();
    setError('');
    const parsedTimes = timeText
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => !Number.isNaN(n));

    if (parsedTimes.length === 0) {
      setError('Enter at least one valid time point in days (> 1.0).');
      return;
    }

    setLoading(true);
    try {
      const payload = {};
      for (const [k, v] of Object.entries(formulation)) {
        payload[k] = Number(v);
      }
      const response = await apiClient.predict({
        model_name: modelName,
        additional_models: overlayModels,
        formulation: payload,
        time_points: parsedTimes,
      });
      const entry = await recordPrediction({
        title,
        formulation: payload,
        timePoints: parsedTimes,
        modelName,
        response,
      });
      navigate(`/results/${entry.id}`);
    } catch (err) {
      setError(err.message || 'Prediction failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300">
            <FlaskConical className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Prediction Input</h1>
            <p className="text-sm text-slate-400">
              212-feature Ablation C formulation builder (Time &gt; 1.0 day).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(referenceData?.presets || []).map((preset) => (
            <button
              key={preset.preset_name}
              type="button"
              onClick={() => applyPreset(preset)}
              className="px-3.5 py-1.5 rounded-xl bg-[#0B1528] border border-cyan-500/35 hover:border-cyan-400 text-xs text-cyan-300 font-semibold transition cursor-pointer"
            >
              {preset.preset_name} Preset
            </button>
          ))}
        </div>
      </div>

      {/* 3-Step Visual Indicator */}
      <GlassCard className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        {[
          ['1', 'Formulation Input', true],
          ['2', 'Select Models & Time Grid', true],
          ['3', 'Run Inference', loading],
        ].map(([num, label, active]) => (
          <div key={num} className="flex items-center gap-2.5">
            <span
              className={`h-6 w-6 rounded-full flex items-center justify-center font-bold ${
                active ? 'pd-gradient-btn text-white' : 'bg-slate-800 text-slate-400'
              }`}
            >
              {num}
            </span>
            <span className={active ? 'text-white font-semibold' : 'text-slate-400'}>{label}</span>
          </div>
        ))}
      </GlassCard>

      {error && (
        <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/40 text-sm text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handlePredict} className="space-y-4">
        <GlassCard className="p-5 grid md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Run Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Primary ML Model</label>
            <select
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-cyan-400"
            >
              {(modelsInfo?.models || [{ name: 'LightGBM', test_mae: 0.129 }]).map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name} (MAE {m.test_mae})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">
              Time Points in Days (&gt; 1.0)
            </label>
            <input
              type="text"
              value={timeText}
              onChange={(e) => setTimeText(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
        </GlassCard>

        {ACCORDION_GROUPS.map((group) => (
          <AccordionSection
            key={group.title}
            title={group.title}
            badge={group.badge}
            icon={group.icon}
            defaultOpen={group.defaultOpen}
          >
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
              {group.fields.map(({ key, label }) => (
                <div key={key}>
                  <label className="block text-xs text-slate-400 mb-1">{label}</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={formulation[key] ?? ''}
                    onChange={(e) =>
                      setFormulation((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white tabular-nums focus:outline-none focus:border-cyan-400"
                  />
                </div>
              ))}
            </div>
          </AccordionSection>
        ))}

        <GlassCard className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="text-xs text-slate-400 font-medium">
              Overlay Models for Multi-Algorithm Curve Comparison:
            </div>
            <div className="flex flex-wrap gap-2">
              {(modelsInfo?.models || []).map((m) => (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => toggleOverlay(m.name)}
                  className={`px-3 py-1 rounded-full text-xs border transition cursor-pointer ${
                    overlayModels.includes(m.name)
                      ? 'pd-active-nav text-cyan-200'
                      : 'bg-[#070F20] border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  {m.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#070F20] border border-slate-700 hover:border-slate-500 text-slate-200 text-sm font-medium cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
            <GradientButton type="submit" disabled={loading} className="px-6 py-2.5">
              <Play className="w-4 h-4" />
              {loading ? 'Running Inference...' : 'Run Prediction'}
            </GradientButton>
          </div>
        </GlassCard>
      </form>
    </div>
  );
}
