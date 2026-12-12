import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { History, Search } from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import { GlassCard, GradientButton } from '../components/ui/PolyDrugUI';

export default function HistoryPage() {
  const { historyItems, setActivePrediction } = useResearch();
  const [queryText, setQueryText] = useState('');

  const filtered = historyItems.filter((item) =>
    `${item.title} ${item.modelName}`.toLowerCase().includes(queryText.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Prediction History</h1>
          <p className="text-sm text-slate-400">
            Researcher runs persisted to Cloud Firestore and current workspace session.
          </p>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-3" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search by title or model..."
            className="pl-8 pr-3 py-2 rounded-xl bg-[#0B1528] border border-slate-700/80 text-xs text-white"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <GlassCard className="p-8 text-center space-y-3">
          <History className="w-8 h-8 text-cyan-400 mx-auto" />
          <p className="text-sm text-slate-400">No prediction runs recorded yet.</p>
          <Link to="/predict" className="inline-block">
            <GradientButton>Run Your First Prediction</GradientButton>
          </Link>
        </GlassCard>
      ) : (
        <GlassCard className="overflow-hidden">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="border-b border-slate-800 text-slate-400 bg-[#070F20]">
              <tr>
                <th className="py-3.5 px-4">#</th>
                <th className="py-3.5 px-4">Title</th>
                <th className="py-3.5 px-4">Date &amp; Time</th>
                <th className="py-3.5 px-4">Model</th>
                <th className="py-3.5 px-4">Points</th>
                <th className="py-3.5 px-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filtered.map((item, idx) => (
                <tr key={item.id} className="hover:bg-slate-800/30">
                  <td className="py-3 px-4 text-slate-500">{idx + 1}</td>
                  <td className="py-3 px-4 font-semibold text-white">{item.title}</td>
                  <td className="py-3 px-4 text-slate-400">
                    {item.createdAtIso ? new Date(item.createdAtIso).toLocaleString() : 'Recorded'}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-medium">
                      {item.modelName}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-300">{item.response?.predictions?.length ?? 0}</td>
                  <td className="py-3 px-4 space-x-3">
                    <Link
                      to={`/results/${item.id}`}
                      onClick={() => setActivePrediction(item)}
                      className="text-cyan-400 hover:underline font-semibold"
                    >
                      Results
                    </Link>
                    <Link
                      to="/reports"
                      onClick={() => setActivePrediction(item)}
                      className="text-violet-300 hover:underline font-semibold"
                    >
                      PDF Report
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      )}
    </div>
  );
}
