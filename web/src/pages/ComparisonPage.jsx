import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { GitCompare } from 'lucide-react';
import { apiClient } from '../services/api';
import { useResearch } from '../context/ResearchContext';
import { GlassCard, GradientButton, SegmentedTabs } from '../components/ui/PolyDrugUI';

const COLORS = ['#22D3EE', '#8B5CF6', '#10B981', '#F59E0B'];

export default function ComparisonPage() {
  const { referenceData, modelsInfo } = useResearch();
  const [viewMode, setViewMode] = useState('curves');
  const [modelName, setModelName] = useState('LightGBM');
  const [timeText, setTimeText] = useState('2, 5, 7, 10, 14, 21, 28, 45, 60');
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function runPresetComparison() {
    const presets = referenceData?.presets || [];
    if (presets.length === 0) {
      setError('Reference presets not loaded yet.');
      return;
    }
    const timePoints = timeText
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => !Number.isNaN(n));

    setLoading(true);
    setError('');
    try {
      const res = await apiClient.compare({
        model_name: modelName,
        time_points: timePoints,
        formulations: presets.map((p) => ({
          label: `${p.preset_name} (#${p.formulation_index})`,
          formulation: p.formulation,
        })),
      });
      setComparison(res);
      setViewMode('curves');
    } catch (err) {
      setError(err.message || 'Comparison request failed.');
    } finally {
      setLoading(false);
    }
  }

  const chartData =
    comparison?.time_points?.map((t, idx) => {
      const row = { time_days: t };
      comparison.comparisons.forEach((c) => {
        row[c.label] = c.predictions[idx]?.release_fraction_clipped ?? null;
      });
      return row;
    }) || [];

  const benchmarkData = (modelsInfo?.models || []).map((m) => ({
    name: m.name.replace('LogisticRegression_TTR', 'LogReg_TTR'),
    MAE: m.test_mae,
    RMSE: m.test_rmse,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Model &amp; Formulation Comparison</h1>
          <p className="text-sm text-slate-400">
            Compare Slow, Medium, and Fast PLGA release profiles or inspect MODEL_CARD.md MAE/RMSE benchmarks.
          </p>
        </div>

        <GradientButton onClick={runPresetComparison} disabled={loading}>
          <GitCompare className="w-4 h-4" />
          {loading ? 'Comparing...' : 'Compare Slow / Medium / Fast Presets'}
        </GradientButton>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <SegmentedTabs
          tabs={[
            { id: 'curves', label: 'Formulation Curves' },
            { id: 'benchmarks', label: 'Model Card Benchmarks (MAE / RMSE)' },
          ]}
          activeTab={viewMode}
          onChange={setViewMode}
        />
      </div>

      <GlassCard className="p-6 grid md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Comparison Model</label>
          <select
            value={modelName}
            onChange={(e) => setModelName(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
          >
            {(modelsInfo?.models || [{ name: 'LightGBM' }]).map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Shared Time Grid (days &gt; 1.0)</label>
          <input
            type="text"
            value={timeText}
            onChange={(e) => setTimeText(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
          />
        </div>
      </GlassCard>

      {error && (
        <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/40 text-sm text-rose-200">
          {error}
        </div>
      )}

      {viewMode === 'benchmarks' && (
        <GlassCard className="p-6 space-y-4">
          <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
            Upstream Hold-Out Test Metrics (MODEL_CARD.md)
          </h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={benchmarkData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} domain={[0, 0.36]} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#050B18', borderColor: '#1E3A5F', color: '#f8fafc' }}
                />
                <Legend />
                <Bar dataKey="MAE" fill="#22D3EE" radius={[6, 6, 0, 0]} />
                <Bar dataKey="RMSE" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      )}

      {viewMode === 'curves' && comparison && (
        <>
          <GlassCard className="p-6 space-y-4">
            <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
              Multi-Formulation Release Overlay ({modelName})
            </h2>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="time_days" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 1]} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#050B18', borderColor: '#1E3A5F', color: '#f8fafc' }}
                  />
                  <Legend />
                  {comparison.comparisons.map((c, idx) => (
                    <Line
                      key={c.label}
                      type="monotone"
                      dataKey={c.label}
                      stroke={COLORS[idx % COLORS.length]}
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

          <GlassCard className="p-6 overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Profile</th>
                  <th className="py-2 pr-4">First Point Release</th>
                  <th className="py-2 pr-4">Final Point Release</th>
                  <th className="py-2">Warnings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {comparison.comparisons.map((c) => {
                  const first = c.predictions[0];
                  const last = c.predictions[c.predictions.length - 1];
                  return (
                    <tr key={c.label}>
                      <td className="py-2.5 pr-4 font-semibold text-white">{c.label}</td>
                      <td className="py-2.5 pr-4 text-cyan-300">
                        {first ? `${first.release_percent.toFixed(1)}% (${first.time_days}d)` : '-'}
                      </td>
                      <td className="py-2.5 pr-4 text-emerald-400">
                        {last ? `${last.release_percent.toFixed(1)}% (${last.time_days}d)` : '-'}
                      </td>
                      <td className="py-2.5 text-slate-400">{c.warnings.length} notice(s)</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </GlassCard>
        </>
      )}
    </div>
  );
}
