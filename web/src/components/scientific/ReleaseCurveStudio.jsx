import React, { useState } from 'react';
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
import { useTheme } from '../../context/ThemeContext';
import { DomainAlert } from '../ui/PolyDrugUI';
import ScientificGlassPanel from './ScientificGlassPanel';

const SERIES_COLORS = ['#14B8A6', '#22D3EE', '#8B5CF6', '#F59E0B', '#EC4899', '#3B82F6', '#10B981'];

export default function ReleaseCurveStudio({
  title,
  modelName,
  predictions = [],
  overlayModels = {},
  warnings = [],
  chartContainerId = 'pd-release-chart',
}) {
  const { isDark } = useTheme();
  const [displayMode, setDisplayMode] = useState('percent'); // 'percent' | 'clipped' | 'raw'

  const overlayNames = Object.keys(overlayModels || {});
  const allSeries = [modelName, ...overlayNames].filter(Boolean);

  // Merge and strictly sort ascending by time_days for valid trajectory plotting
  const byTime = new Map();
  predictions.forEach((pt) => {
    const t = Number(pt.time_days);
    if (!byTime.has(t)) byTime.set(t, { time_days: t });
    byTime.get(t)[modelName] =
      displayMode === 'raw'
        ? pt.release_fraction_raw
        : displayMode === 'clipped'
        ? pt.release_fraction_clipped
        : pt.release_percent;
  });

  overlayNames.forEach((m) => {
    (overlayModels[m] || []).forEach((pt) => {
      const t = Number(pt.time_days);
      if (!byTime.has(t)) byTime.set(t, { time_days: t });
      byTime.get(t)[m] =
        displayMode === 'raw'
          ? pt.release_fraction_raw
          : displayMode === 'clipped'
          ? pt.release_fraction_clipped
          : pt.release_percent;
    });
  });

  const chartData = Array.from(byTime.values()).sort((a, b) => a.time_days - b.time_days);

  const yDomain =
    displayMode === 'raw' ? ['auto', 'auto'] : displayMode === 'clipped' ? [0, 1] : [0, 100];
  const yLabel =
    displayMode === 'raw'
      ? 'Raw Fraction'
      : displayMode === 'clipped'
      ? 'Clipped [0–1]'
      : 'Release (%)';

  return (
    <ScientificGlassPanel className="p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
            {title || 'Cumulative Release Trajectory'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {displayMode === 'raw'
              ? 'Unclipped raw ML regression outputs (may extend beyond [0, 1]).'
              : displayMode === 'clipped'
              ? 'Derived fraction clipped to [0.0, 1.0]. Toggle Raw to inspect unconstrained model behavior.'
              : 'Derived cumulative release percentage from clipped [0, 1] values.'}
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#070F20] border border-slate-700/80 gap-1 text-xs">
          {[
            ['percent', 'Percent (%)'],
            ['clipped', 'Clipped [0–1]'],
            ['raw', 'Raw Output'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setDisplayMode(id)}
              className={`px-3 py-1 rounded-lg font-semibold transition cursor-pointer ${
                displayMode === id ? 'pd-gradient-btn text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {warnings.length > 0 && (
        <DomainAlert title="Scientific Applicability & Output Notices" items={warnings} />
      )}

      <div id={chartContainerId} className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} />
            <XAxis
              dataKey="time_days"
              stroke={isDark ? '#94a3b8' : '#475569'}
              fontSize={12}
              label={{
                value: 'Time (days > 1.0)',
                position: 'insideBottom',
                offset: -4,
                fill: isDark ? '#94a3b8' : '#475569',
              }}
            />
            <YAxis
              stroke={isDark ? '#94a3b8' : '#475569'}
              fontSize={12}
              domain={yDomain}
              label={{
                value: yLabel,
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
            {allSeries.map((name, idx) => (
              <Line
                key={name}
                type="monotone"
                dataKey={name}
                stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                strokeWidth={idx === 0 ? 3 : 2}
                dot={{ r: 3 }}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ScientificGlassPanel>
  );
}
