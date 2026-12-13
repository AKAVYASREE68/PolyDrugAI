import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Compass, Cpu, FlaskConical, ShieldAlert } from 'lucide-react';
import { apiClient } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useResearch } from '../context/ResearchContext';
import { useTheme } from '../context/ThemeContext';
import FormulationCarousel from '../components/scientific/FormulationCarousel';
import ModelIntelligencePanel from '../components/scientific/ModelIntelligencePanel';
import ReleaseCurveStudio from '../components/scientific/ReleaseCurveStudio';
import ScientificGlassPanel from '../components/scientific/ScientificGlassPanel';
import { GradientButton, SegmentedTabs } from '../components/ui/PolyDrugUI';

export default function DashboardPage() {
  const { user, effectiveTier } = useAuth();
  const { isDark } = useTheme();
  const {
    health,
    modelsInfo,
    referenceData,
    historyItems,
    savedReports,
    favorites,
    toggleFavorite,
    quotaInfo,
    activePrediction,
    setDraftFormulation,
  } = useResearch();

  const navigate = useNavigate();
  const [metricTab, setMetricTab] = useState('BOTH');
  const [previewResponse, setPreviewResponse] = useState(null);

  useEffect(() => {
    if (activePrediction?.response?.predictions?.length) {
      setPreviewResponse({
        title: activePrediction.title,
        modelName: activePrediction.modelName,
        response: activePrediction.response,
      });
      return;
    }
    // Use experimental points embedded in Medium preset for zero-quota passive preview!
    const med = referenceData?.presets?.find((p) => p.preset_name === 'Medium');
    if (!med?.experimental_points_gt1d?.length) return;
    setPreviewResponse({
      title: `Experimental Reference Trajectory – Medium Preset (#${med.formulation_index})`,
      modelName: 'Observed Experimental (standardized_df.pkl)',
      response: {
        predictions: med.experimental_points_gt1d.map((pt) => ({
          time_days: pt.time_days,
          release_fraction_raw: pt.release_fraction,
          release_fraction_clipped: Math.max(0, Math.min(1, pt.release_fraction)),
          release_percent: Math.max(0, Math.min(1, pt.release_fraction)) * 100,
        })),
        warnings: [],
      },
    });
  }, [activePrediction, referenceData]);

  const modelChartData = (modelsInfo?.models || []).map((m) => ({
    name: m.name.replace('LogisticRegression_TTR', 'LogReg_TTR'),
    MAE: m.test_mae,
    RMSE: m.test_rmse,
  }));

  function handleSelectPreset(preset) {
    setDraftFormulation({
      label: `${preset.preset_name} Preset (#${preset.formulation_index})`,
      formulation: preset.formulation,
      timePoints: preset.suggested_time_points,
    });
    navigate('/predict');
  }

  return (
    <div className="space-y-6">
      {/* Top Analytical Hero & Quota Summary */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <ScientificGlassPanel className="lg:col-span-5 p-6 flex flex-col justify-between gap-5" accent="emerald">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[11px] font-semibold uppercase">
                {effectiveTier} workspace
              </span>
              <span className="text-xs text-slate-400 tabular-nums">
                {health ? `${health.models_loaded}/${health.total_models} ML Models Online` : 'Connecting to ML API...'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              PLGA Release Research Studio
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Predict cumulative release trajectories using 7 preserved ML models, compare formulation kinetics, and archive verified PDF reports.
            </p>
          </div>

          {/* Account Tier & Real Activity Strip */}
          <div className="grid grid-cols-3 gap-2.5 text-xs tabular-nums">
            <div className="p-3 rounded-xl bg-[#070F20] border border-slate-800">
              <div className="text-slate-400 text-[11px]">Runs Left Today</div>
              <div className="text-lg font-bold text-emerald-300 mt-0.5">
                {quotaInfo
                  ? `${quotaInfo.daily_predictions_remaining}/${quotaInfo.daily_prediction_limit}`
                  : '—'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#070F20] border border-slate-800">
              <div className="text-slate-400 text-[11px]">Saved History</div>
              <div className="text-lg font-bold text-cyan-300 mt-0.5">
                {user ? `${historyItems.length}/${quotaInfo?.max_saved_predictions ?? 10}` : '0 (Guest)'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#070F20] border border-slate-800">
              <div className="text-slate-400 text-[11px]">Cloud Reports</div>
              <div className="text-lg font-bold text-violet-300 mt-0.5">
                {user ? savedReports.length : 'Locked'}
              </div>
            </div>
          </div>

          {!user && (
            <div className="p-3 rounded-xl bg-cyan-950/35 border border-cyan-500/30 text-xs text-cyan-100 flex items-start gap-2.5">
              <Compass className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
              <div>
                <strong>Guest Explorer Mode:</strong> 2 LightGBM preset runs/day.{' '}
                <Link to="/register" className="underline font-semibold text-emerald-300">
                  Register free
                </Link>{' '}
                to unlock all 7 models, custom formulations, cloud history, &amp; PDF exports.
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <Link to="/predict">
              <GradientButton>
                <FlaskConical className="w-4 h-4" />
                Guided Prediction Wizard <ArrowRight className="w-4 h-4" />
              </GradientButton>
            </Link>
            {user && (
              <Link
                to="/compare"
                className="px-4 py-2.5 rounded-xl bg-[#070F20] border border-slate-700 hover:border-teal-400/50 text-xs font-semibold text-slate-200 inline-flex items-center"
              >
                Compare Presets
              </Link>
            )}
          </div>
        </ScientificGlassPanel>

        <div className="lg:col-span-7">
          {previewResponse ? (
            <ReleaseCurveStudio
              title={previewResponse.title}
              modelName={previewResponse.modelName}
              predictions={previewResponse.response?.predictions || []}
              overlayModels={previewResponse.response?.overlay_models || {}}
              warnings={previewResponse.response?.warnings || []}
            />
          ) : (
            <ScientificGlassPanel className="p-8 h-full flex flex-col items-center justify-center text-center space-y-3">
              <Cpu className="w-8 h-8 text-teal-400" />
              <div className="text-sm font-semibold text-white">Loading Dataset Preview</div>
              <p className="text-xs text-slate-400 max-w-sm">
                Once the Flask ML API responds, experimental reference curves and predictions render here.
              </p>
            </ScientificGlassPanel>
          )}
        </div>
      </div>

      {/* Formulation Carousel */}
      <FormulationCarousel
        presets={referenceData?.presets || []}
        favorites={favorites}
        onSelectPreset={handleSelectPreset}
        onToggleFavorite={toggleFavorite}
      />

      {/* 7-Model Hold-Out Comparison & Registry */}
      <div className="grid lg:grid-cols-12 gap-6">
        <ScientificGlassPanel className="lg:col-span-7 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Model Benchmarks (MODEL_CARD.md Hold-Out)
              </h2>
              <p className="text-xs text-slate-400">
                Reported 20% formulation hold-out error across 7 preserved models (lower is better).
              </p>
            </div>
            <SegmentedTabs
              tabs={[
                { id: 'MAE', label: 'MAE' },
                { id: 'RMSE', label: 'RMSE' },
                { id: 'BOTH', label: 'Both' },
              ]}
              activeTab={metricTab}
              onChange={setMetricTab}
            />
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modelChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="name" stroke={isDark ? '#94a3b8' : '#475569'} fontSize={11} />
                <YAxis stroke={isDark ? '#94a3b8' : '#475569'} fontSize={11} domain={[0, 'auto']} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#050B18' : '#ffffff',
                    borderColor: isDark ? '#1E3A5F' : '#cbd5e1',
                    color: isDark ? '#f8fafc' : '#0f172a',
                  }}
                />
                <Legend />
                {(metricTab === 'MAE' || metricTab === 'BOTH') && (
                  <Bar dataKey="MAE" fill="#14B8A6" radius={[6, 6, 0, 0]} />
                )}
                {(metricTab === 'RMSE' || metricTab === 'BOTH') && (
                  <Bar dataKey="RMSE" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ScientificGlassPanel>

        <div className="lg:col-span-5 space-y-4">
          <ModelIntelligencePanel
            models={modelsInfo?.models || []}
            allowedModels={quotaInfo?.allowed_models || null}
            selectedModel={modelsInfo?.default_model || 'LightGBM'}
          />
          {quotaInfo?.proposed_pro_limits && !quotaInfo.proposed_pro_limits.billing_enabled && (
            <div className="p-4 rounded-xl bg-[#070F20] border border-slate-800 text-xs text-slate-400 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-white font-semibold">Research Pro Architecture Ready:</span>{' '}
                Up to {quotaInfo.proposed_pro_limits.daily_prediction_limit} runs/day &amp;{' '}
                {quotaInfo.proposed_pro_limits.daily_pdf_upload_limit} PDFs/day configurable via verified claims/Firestore (billing disabled).
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
