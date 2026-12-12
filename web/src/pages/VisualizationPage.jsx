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
import { GlassCard, GradientButton } from '../components/ui/PolyDrugUI';

const SERIES_COLORS = ['#22D3EE', '#8B5CF6', '#F59E0B', '#10B981', '#EC4899', '#3B82F6'];

export default function VisualizationPage() {
  const { activePrediction, historyItems } = useResearch();
  const [useRaw, setUseRaw] = useState(false);
  const [refId, setRefId] = useState('264');
  const [experimentalCurve, setExperimentalCurve] = useState(null);
  const [expError, setExpError] = useState('');

  const entry = activePrediction || historyItems[0];

  async function loadExperimental() {
    setExpError('');
    try {
      const data = await apiClient.getReferenceFormulation(Number(refId));
      setExperimentalCurve(data);
    } catch (err) {
      setExpError(err.message || 'Reference formulation not found.');
      setExperimentalCurve(null);
    }
  }

  if (!entry) {
    return (
      <GlassCard className="p-8 text-center space-y-4">
        <h1 className="text-xl font-bold text-white">Release Visualization</h1>
        <p className="text-sm text-slate-400">Run a prediction first to view interactive release curves.</p>
        <Link to="/predict" className="inline-block">
          <GradientButton>Open Formulation Prediction</GradientButton>
        </Link>
      </GlassCard>
    );
  }

  const { modelName, response } = entry;
  const primaryPts = response?.predictions || [];
  const overlays = response?.overlay_models || {};
  const overlayNames = Object.keys(overlays);

  const chartData = primaryPts.map((pt, idx) => {
    const row = {
      time_days: pt.time_days,
      [modelName]: useRaw ? pt.release_fraction_raw : pt.release_fraction_clipped,
    };
    overlayNames.forEach((m) => {
      const mPt = overlays[m]?.[idx];
      if (mPt) {
        row[m] = useRaw ? mPt.release_fraction_raw : mPt.release_fraction_clipped;
      }
    });
    return row;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Release Visualization</h1>
          <p className="text-sm text-slate-400">
            Interactive cumulative release curves across primary and overlay ML models.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-200 bg-[#0B1528] border border-cyan-500/30 px-3.5 py-2 rounded-xl cursor-pointer">
          <input
            type="checkbox"
            checked={useRaw}
            onChange={(e) => setUseRaw(e.target.checked)}
            className="accent-cyan-400"
          />
          Show Unclipped Raw Predictions
        </label>
      </div>

      <GlassCard className="p-6 space-y-4">
        <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
          Predicted Release Trajectory – {entry.title}
        </h2>
        <div className="h-88">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="time_days"
                stroke="#94a3b8"
                fontSize={12}
                label={{ value: 'Time (days)', position: 'insideBottom', offset: -4, fill: '#94a3b8' }}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={12}
                domain={useRaw ? ['auto', 'auto'] : [0, 1]}
                label={{ value: 'Cumulative Release', angle: -90, position: 'insideLeft', fill: '#94a3b8' }}
              />
              <Tooltip
                contentStyle={{ backgroundColor: '#050B18', borderColor: '#1E3A5F', color: '#f8fafc' }}
              />
              <Legend />
              {[modelName, ...overlayNames].map((name, i) => (
                <Line
                  key={name}
                  type="monotone"
                  dataKey={name}
                  stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
                  strokeWidth={i === 0 ? 3 : 2}
                  dot={{ r: 3 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </GlassCard>

      <GlassCard className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              Experimental Reference Curve Inspector (standardized_df.pkl)
            </h2>
            <p className="text-xs text-slate-400">
              Inspect measured experimental release values for any Formulation_Index (e.g., 264, 107, 142, 1).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={refId}
              onChange={(e) => setRefId(e.target.value)}
              className="w-24 px-3 py-2 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
            />
            <GradientButton onClick={loadExperimental}>Load Experimental</GradientButton>
          </div>
        </div>

        {expError && <p className="text-xs text-rose-400">{expError}</p>}

        {experimentalCurve && (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={experimentalCurve.experimental_points_gt1d}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time_days" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} domain={[0, 1.1]} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#050B18', borderColor: '#1E3A5F', color: '#f8fafc' }}
                />
                <Line
                  type="monotone"
                  dataKey="release_fraction"
                  name={`Experimental Formulation #${experimentalCurve.formulation_index}`}
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
