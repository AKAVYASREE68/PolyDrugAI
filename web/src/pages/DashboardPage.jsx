import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Beaker, Cpu, Database, FlaskConical, History } from 'lucide-react';
import { apiClient } from '../services/api';
import { useResearch } from '../context/ResearchContext';
import {
  GlassCard,
  GradientButton,
  MicroparticleVisual,
  SegmentedTabs,
  StatCard,
} from '../components/ui/PolyDrugUI';

export default function DashboardPage() {
  const { health, modelsInfo, referenceData, historyItems, activePrediction, setDraftFormulation } =
    useResearch();
  const [metricTab, setMetricTab] = useState('MAE');
  const [overviewCurve, setOverviewCurve] = useState([]);

  // Fetch real live overview curve from the Medium preset (Formulation #107) if no active run exists
  useEffect(() => {
    if (activePrediction?.response?.predictions?.length) {
      setOverviewCurve(
        activePrediction.response.predictions.map((p) => ({
          day: p.time_days,
          release: p.release_percent,
        }))
      );
      return;
    }
    const med = referenceData?.presets?.find((p) => p.preset_name === 'Medium');
    if (!med) return;
    apiClient
      .predict({
        model_name: 'LightGBM',
        formulation: med.formulation,
        time_points: [2, 5, 7, 10, 14, 21, 28],
      })
      .then((res) => {
        setOverviewCurve(
          res.predictions.map((p) => ({
            day: p.time_days,
            release: p.release_percent,
          }))
        );
      })
      .catch(() => {});
  }, [activePrediction, referenceData]);

  const modelChartData = (modelsInfo?.models || []).map((m) => ({
    name: m.name.replace('LogisticRegression_TTR', 'LogReg_TTR'),
    MAE: m.test_mae,
    RMSE: m.test_rmse,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-sm text-slate-400">
            Overview of your research workspace, preserved ML models, and PLGA reference dataset.
          </p>
        </div>
        <Link to="/predict">
          <GradientButton>
            <FlaskConical className="w-4 h-4" />
            Start New Prediction
          </GradientButton>
        </Link>
      </div>

      {/* 4 Real KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Recorded Predictions"
          value={historyItems.length}
          subtitle="Session & Firestore runs"
          icon={History}
          accent="cyan"
        />
        <StatCard
          title="PLGA Formulations"
          value={referenceData?.summary?.unique_formulations ?? 347}
          subtitle={`${referenceData?.summary?.ablation_c_rows_gt_1d ?? 4410} points > 1.0d`}
          icon={Database}
          accent="violet"
        />
        <StatCard
          title="Reference Drug Signatures"
          value={referenceData?.summary?.unique_drugs ?? 94}
          subtitle="From standardized_df.pkl"
          icon={Beaker}
          accent="cyan"
        />
        <StatCard
          title="Trained ML Models"
          value={health ? `${health.models_loaded} / ${health.total_models}` : 'Offline'}
          subtitle={`Default: ${modelsInfo?.default_model || 'LightGBM'}`}
          icon={Cpu}
          accent="emerald"
        />
      </div>

      {/* Featured PLGA Banner + Live Drug Release Overview Mini-Chart */}
      <div className="grid lg:grid-cols-12 gap-6">
        <GlassCard className="lg:col-span-7 p-6 flex flex-col sm:flex-row items-center justify-between gap-6 relative overflow-hidden">
          <div className="space-y-4 max-w-md">
            <div className="inline-flex px-3 py-1 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-300 text-xs font-medium">
              Ablation C • Descriptors + PK Params
            </div>
            <h2 className="text-2xl font-bold text-white">PLGA Microparticles</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Controlled drug release prediction using 7 preserved ML models trained on harmonized PLGA microparticle formulations (Time &gt; 1.0 day).
            </p>
            <Link to="/predict" className="inline-block">
              <GradientButton>
                Start New Prediction <ArrowRight className="w-4 h-4" />
              </GradientButton>
            </Link>
          </div>
          <MicroparticleVisual />
        </GlassCard>

        <GlassCard className="lg:col-span-5 p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Drug Release Overview</h2>
              <p className="text-xs text-slate-400">
                {activePrediction
                  ? `Latest: ${activePrediction.title}`
                  : 'Live LightGBM preview (Medium Preset #107)'}
              </p>
            </div>
            <Link to="/visualize" className="text-xs text-cyan-400 hover:underline">
              Expand &rarr;
            </Link>
          </div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={overviewCurve}>
                <defs>
                  <linearGradient id="overviewArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#050B18', borderColor: '#1E3A5F', color: '#f8fafc' }}
                />
                <Area
                  type="monotone"
                  dataKey="release"
                  name="Release (%)"
                  stroke="#22D3EE"
                  strokeWidth={2.5}
                  fill="url(#overviewArea)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>

      {/* Model Card Hold-Out Comparison + Verified Presets */}
      <div className="grid lg:grid-cols-12 gap-6">
        <GlassCard className="lg:col-span-7 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Model Comparison (MODEL_CARD.md Hold-Out)
              </h2>
              <p className="text-xs text-slate-400">
                Verified test-set error on 20% formulation hold-out split (lower is better).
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
                <defs>
                  <linearGradient id="cyanBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22D3EE" />
                    <stop offset="100%" stopColor="#0284C7" />
                  </linearGradient>
                  <linearGradient id="violetBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A855F7" />
                    <stop offset="100%" stopColor="#6366F1" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} domain={[0, 0.36]} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#050B18', borderColor: '#1E3A5F', color: '#f8fafc' }}
                />
                <Legend />
                {(metricTab === 'MAE' || metricTab === 'BOTH') && (
                  <Bar dataKey="MAE" fill="url(#cyanBar)" radius={[6, 6, 0, 0]} />
                )}
                {(metricTab === 'RMSE' || metricTab === 'BOTH') && (
                  <Bar dataKey="RMSE" fill="url(#violetBar)" radius={[6, 6, 0, 0]} />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5 p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">Verified Formulation Presets</h2>
            <p className="text-xs text-slate-400">
              Converged PLGA microparticle formulations from standardized_df.pkl.
            </p>
          </div>
          <div className="space-y-3">
            {(referenceData?.presets || []).map((preset) => (
              <div
                key={preset.preset_name}
                className="p-4 rounded-xl bg-[#070F20] border border-slate-800 hover:border-cyan-500/40 flex items-center justify-between gap-3 transition"
              >
                <div>
                  <div className="text-sm font-semibold text-cyan-300">
                    {preset.preset_name} Release Preset
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{preset.description}</div>
                </div>
                <Link
                  to="/predict"
                  onClick={() =>
                    setDraftFormulation({
                      label: `${preset.preset_name} Preset (#${preset.formulation_index})`,
                      formulation: preset.formulation,
                      timePoints: preset.suggested_time_points,
                    })
                  }
                  className="shrink-0 px-3.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-semibold"
                >
                  Load
                </Link>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
