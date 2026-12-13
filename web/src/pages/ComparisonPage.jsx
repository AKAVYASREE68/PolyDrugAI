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
import { useAuth } from '../context/AuthContext';
import { useResearch } from '../context/ResearchContext';
import { useTheme } from '../context/ThemeContext';
import { apiClient } from '../services/api';
import ScientificGlassPanel from '../components/scientific/ScientificGlassPanel';
import { GradientButton, SegmentedTabs } from '../components/ui/PolyDrugUI';

const COLORS = ['#14B8A6', '#22D3EE', '#8B5CF6', '#F59E0B'];

export default function ComparisonPage() {
  const { user } = useAuth();
  const { referenceData, modelsInfo, refreshQuota } = useResearch();
  const { isDark } = useTheme();
  const [viewMode, setViewMode] = useState('curves');
  const [unitMode, setUnitMode] = useState('percent');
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

    const tokens = timeText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsed = [];
    for (const tok of tokens) {
      const n = Number(tok);
      if (!Number.isFinite(n) || n <= 1.0) {
        setError(`Invalid time entry "${tok}". All time points must be finite numbers > 1.0.`);
        return;
      }
      parsed.push(n);
    }
    if (parsed.length === 0) {
      setError('Provide at least one valid time point > 1.0.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const idToken = user ? await user.getIdToken() : null;
      const res = await apiClient.compare(
        {
          model_name: modelName,
          time_points: [...parsed].sort((a, b) => a - b),
          formulations: presets.map((p) => ({
            label: `${p.preset_name} (#${p.formulation_index})`,
            formulation: p.formulation,
          })),
        },
        { idToken }
      );
      setComparison(res);
      setViewMode('curves');
      refreshQuota();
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
        const pt = c.predictions[idx];
        row[c.label] = pt
          ? unitMode === 'percent'
            ? pt.release_percent
            : pt.release_fraction_clipped
          : null;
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

        {viewMode === 'curves' && (
          <SegmentedTabs
            tabs={[
              { id: 'percent', label: 'Percent (%)' },
              { id: 'fraction', label: 'Fraction [0–1]' },
            ]}
            activeTab={unitMode}
            onChange={setUnitMode}
          />
        )}
      </div>

      <ScientificGlassPanel className="p-6 grid md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="cmp-model" className="block text-xs text-slate-400 mb-1.5">
            Comparison Model
          </label>
          <select
            id="cmp-model"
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
          <label htmlFor="cmp-times" className="block text-xs text-slate-400 mb-1.5">
            Shared Time Grid (days &gt; 1.0)
          </label>
          <input
            id="cmp-times"
            type="text"
            value={timeText}
            onChange={(e) => setTimeText(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
          />
        </div>
      </ScientificGlassPanel>

      {error && (
        <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/40 text-sm text-rose-200">
          {error}
        </div>
      )}

      {viewMode === 'benchmarks' && (
        <ScientificGlassPanel className="p-6 space-y-4">
          <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
            Upstream Hold-Out Test Metrics (MODEL_CARD.md)
          </h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={benchmarkData}>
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
                <Bar dataKey="MAE" fill="#14B8A6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="RMSE" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ScientificGlassPanel>
      )}

      {viewMode === 'curves' && comparison && (
        <>
          <ScientificGlassPanel className="p-6 space-y-4">
            <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
              Multi-Formulation Release Overlay ({modelName})
            </h2>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} />
                  <XAxis dataKey="time_days" stroke={isDark ? '#94a3b8' : '#475569'} fontSize={12} />
                  <YAxis
                    stroke={isDark ? '#94a3b8' : '#475569'}
                    fontSize={12}
                    domain={unitMode === 'percent' ? [0, 100] : [0, 1]}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#050B18' : '#ffffff',
                      borderColor: isDark ? '#1E3A5F' : '#cbd5e1',
                      color: isDark ? '#f8fafc' : '#0f172a',
                    }}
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
          </ScientificGlassPanel>

          <ScientificGlassPanel className="p-6 overflow-x-auto">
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
          </ScientificGlassPanel>
        </>
      )}
    </div>
  );
}
