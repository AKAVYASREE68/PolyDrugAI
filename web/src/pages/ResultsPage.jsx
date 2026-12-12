import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
import { Award, BarChart3, FileText } from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import { DomainAlert, GlassCard, GradientButton, SegmentedTabs } from '../components/ui/PolyDrugUI';

const SERIES_COLORS = ['#22D3EE', '#8B5CF6', '#F59E0B', '#10B981', '#EC4899', '#3B82F6'];

export default function ResultsPage() {
  const { id } = useParams();
  const { activePrediction, historyItems } = useResearch();
  const [activeTab, setActiveTab] = useState('profile');

  const entry =
    (id && historyItems.find((item) => item.id === id)) || activePrediction || historyItems[0];

  if (!entry) {
    return (
      <GlassCard className="p-8 text-center space-y-4">
        <h1 className="text-xl font-bold text-white">No Prediction Results Yet</h1>
        <p className="text-sm text-slate-400">
          Submit a formulation in Prediction Input to inspect cumulative release fractions and warnings.
        </p>
        <Link to="/predict" className="inline-block">
          <GradientButton>Go to Formulation Prediction</GradientButton>
        </Link>
      </GlassCard>
    );
  }

  const { title, modelName, response, formulation } = entry;
  const predictions = response?.predictions || [];
  const overlays = response?.overlay_models || {};
  const overlayNames = Object.keys(overlays);
  const warnings = response?.warnings || [];
  const modelInfo = response?.model_info || {};
  const domain = response?.domain_applicability || {};

  const chartData = predictions.map((pt, idx) => {
    const row = {
      time_days: pt.time_days,
      [modelName]: pt.release_percent,
    };
    overlayNames.forEach((m) => {
      if (overlays[m]?.[idx]) row[m] = overlays[m][idx].release_percent;
    });
    return row;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">{title || 'Prediction Results'}</h1>
          <p className="text-sm text-slate-400">
            Primary Model: <span className="text-cyan-300 font-semibold">{modelName}</span> ({modelInfo.algorithm})
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/visualize"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B1528] border border-cyan-500/35 text-cyan-300 text-sm font-medium"
          >
            <BarChart3 className="w-4 h-4" /> Full Visualization
          </Link>
          <Link to="/reports">
            <GradientButton>
              <FileText className="w-4 h-4" /> Export PDF Report
            </GradientButton>
          </Link>
        </div>
      </div>

      <SegmentedTabs
        tabs={[
          { id: 'profile', label: 'Release Profile' },
          { id: 'performance', label: 'Model Performance' },
          { id: 'details', label: 'Details & Inputs' },
        ]}
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      {warnings.length > 0 && (
        <DomainAlert title="Scientific Applicability & Output Notices" items={warnings} />
      )}

      {activeTab === 'profile' && (
        <GlassCard className="p-6 space-y-6">
          <div className="h-80">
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
                  domain={[0, 100]}
                  label={{ value: 'Cumulative Release (%)', angle: -90, position: 'insideLeft', fill: '#94a3b8' }}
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

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#070F20] border border-slate-800 flex items-center gap-3">
              <Award className="w-6 h-6 text-amber-400 shrink-0" />
              <div>
                <div className="text-[11px] text-slate-400">Selected Model</div>
                <div className="text-base font-bold text-white">{modelInfo.name || modelName}</div>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#070F20] border border-slate-800">
              <div className="text-[11px] text-slate-400">Hold-Out Test MAE</div>
              <div className="text-xl font-bold text-cyan-300 tabular-nums">
                {modelInfo.reported_test_mae ?? 'N/A'}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#070F20] border border-slate-800">
              <div className="text-[11px] text-slate-400">Hold-Out Test RMSE</div>
              <div className="text-xl font-bold text-violet-300 tabular-nums">
                {modelInfo.reported_test_rmse ?? 'N/A'}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4">Time (days)</th>
                  <th className="py-2.5 pr-4">Raw Release Fraction</th>
                  <th className="py-2.5 pr-4">Clipped Fraction [0–1]</th>
                  <th className="py-2.5">Cumulative Release (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {predictions.map((pt) => (
                  <tr key={pt.time_days} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-4 font-semibold text-white">{pt.time_days.toFixed(2)}</td>
                    <td className="py-2.5 pr-4 text-slate-300">{pt.release_fraction_raw.toFixed(4)}</td>
                    <td className="py-2.5 pr-4 text-cyan-300 font-medium">
                      {pt.release_fraction_clipped.toFixed(4)}
                    </td>
                    <td className="py-2.5 text-emerald-400 font-semibold">
                      {pt.release_percent.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {activeTab === 'performance' && (
        <GlassCard className="p-6 space-y-4 text-sm">
          <h2 className="text-base font-semibold text-white">Verified Model Card Benchmarks</h2>
          <p className="text-xs text-slate-400">
            Metrics below reflect the original upstream MODEL_CARD.md hold-out evaluation (20% formulation split). PolyDrug AI does not fabricate run-specific R² or uncertainty bounds.
          </p>
          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-[#070F20] border border-slate-800 space-y-1.5">
              <div className="text-slate-400">Algorithm</div>
              <div className="text-white font-semibold">{modelInfo.algorithm}</div>
              <div className="text-slate-400 pt-2">Notes</div>
              <div className="text-slate-300">{modelInfo.notes}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#070F20] border border-slate-800 space-y-1.5">
              <div className="text-slate-400">Domain Applicability</div>
              <div className="text-cyan-300">{domain.domain}</div>
              <div className="text-slate-400 pt-2">SHAP / Uncertainty Supported</div>
              <div className="text-amber-300">No (absent in frozen upstream artifacts)</div>
            </div>
          </div>
        </GlassCard>
      )}

      {activeTab === 'details' && (
        <GlassCard className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Submitted Formulation Descriptors</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs tabular-nums">
            {Object.entries(formulation || {}).map(([k, v]) => (
              <div key={k} className="p-3 rounded-xl bg-[#070F20] border border-slate-800 flex justify-between">
                <span className="text-slate-400">{k}</span>
                <span className="text-white font-semibold">{v}</span>
              </div>
            ))}
          </div>
        </GlassCard>
      )}
    </div>
  );
}
