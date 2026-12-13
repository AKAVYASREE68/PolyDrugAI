import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiClient } from '../services/api';
import { useResearch } from '../context/ResearchContext';
import { useTheme } from '../context/ThemeContext';
import ReleaseCurveStudio from '../components/scientific/ReleaseCurveStudio';
import ScientificGlassPanel from '../components/scientific/ScientificGlassPanel';
import { GradientButton } from '../components/ui/PolyDrugUI';

export default function VisualizationPage() {
  const { activePrediction, historyItems } = useResearch();
  const { isDark } = useTheme();
  const [refId, setRefId] = useState('264');
  const [experimentalCurve, setExperimentalCurve] = useState(null);
  const [loadingExp, setLoadingExp] = useState(false);
  const [expError, setExpError] = useState('');

  const entry = activePrediction || historyItems[0];

  async function loadExperimental() {
    setExpError('');
    setLoadingExp(true);
    try {
      const data = await apiClient.getReferenceFormulation(Number(refId));
      setExperimentalCurve(data);
    } catch (err) {
      setExpError(err.message || 'Reference formulation not found.');
      setExperimentalCurve(null);
    } finally {
      setLoadingExp(false);
    }
  }

  if (!entry) {
    return (
      <ScientificGlassPanel className="p-8 text-center space-y-4">
        <h1 className="text-xl font-bold text-white">Release Visualization</h1>
        <p className="text-sm text-slate-400">
          Run a prediction first to view interactive release curves and experimental overlays.
        </p>
        <Link to="/predict" className="inline-block">
          <GradientButton>Open Prediction Wizard</GradientButton>
        </Link>
      </ScientificGlassPanel>
    );
  }

  const { modelName, response } = entry;
  const primaryPts = response?.predictions || [];
  const overlays = response?.overlay_models || {};

  // Build combined Predicted vs Experimental curve on sorted unified time axis
  const combinedOverlayData = (() => {
    if (!experimentalCurve) return [];
    const byT = new Map();
    primaryPts.forEach((pt) => {
      const t = Number(pt.time_days);
      if (!byT.has(t)) byT.set(t, { time_days: t });
      byT.get(t).predicted = pt.release_fraction_clipped;
    });
    (experimentalCurve.experimental_points_gt1d || []).forEach((pt) => {
      const t = Number(pt.time_days);
      if (!byT.has(t)) byT.set(t, { time_days: t });
      byT.get(t).experimental = pt.release_fraction;
    });
    return Array.from(byT.values()).sort((a, b) => a.time_days - b.time_days);
  })();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Release Curve Studio</h1>
        <p className="text-sm text-slate-400">
          Inspect sorted predicted trajectories (raw &amp; clipped) and overlay experimental data from{' '}
          <code>standardized_df.pkl</code>.
        </p>
      </div>

      <ReleaseCurveStudio
        title={`Predicted Trajectory – ${entry.title}`}
        modelName={modelName}
        predictions={primaryPts}
        overlayModels={overlays}
        warnings={response?.warnings || []}
      />

      <ScientificGlassPanel className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              Experimental vs Predicted Overlay (standardized_df.pkl)
            </h2>
            <p className="text-xs text-slate-400">
              Load measured release values for any Formulation_Index (e.g., 264, 107, 142, 1) to compare visually.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="exp-form-id" className="sr-only">
              Reference Formulation Index
            </label>
            <input
              id="exp-form-id"
              type="number"
              min="1"
              value={refId}
              onChange={(e) => setRefId(e.target.value)}
              className="w-24 px-3 py-2 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
            />
            <GradientButton onClick={loadExperimental} disabled={loadingExp}>
              {loadingExp ? 'Loading...' : 'Overlay Experimental'}
            </GradientButton>
          </div>
        </div>

        {expError && <p className="text-xs text-rose-400">{expError}</p>}

        {experimentalCurve && (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={combinedOverlayData}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} />
                <XAxis
                  dataKey="time_days"
                  stroke={isDark ? '#94a3b8' : '#475569'}
                  fontSize={11}
                  label={{
                    value: 'Time (days)',
                    position: 'insideBottom',
                    offset: -4,
                    fill: isDark ? '#94a3b8' : '#475569',
                  }}
                />
                <YAxis
                  stroke={isDark ? '#94a3b8' : '#475569'}
                  fontSize={11}
                  domain={[0, 'auto']}
                  label={{
                    value: 'Release Fraction',
                    angle: -90,
                    position: 'insideLeft',
                    fill: isDark ? '#94a3b8' : '#475569',
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#050B18' : '#ffffff',
                    borderColor: isDark ? '#1E3A5F' : '#cbd5e1',
                    color: isDark ? '#f8fafc' : '#0f172a',
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="predicted"
                  name={`Predicted (${modelName} Clipped)`}
                  stroke="#22D3EE"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="experimental"
                  name={`Experimental Formulation #${experimentalCurve.formulation_index}`}
                  stroke="#10B981"
                  strokeWidth={2.5}
                  strokeDasharray="5 3"
                  dot={{ r: 4 }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </ScientificGlassPanel>
    </div>
  );
}
