import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, History, Search, Trash2 } from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import { exportPredictionCsv } from '../utils/pdfReport';
import ScientificGlassPanel from '../components/scientific/ScientificGlassPanel';
import { GradientButton } from '../components/ui/PolyDrugUI';

export default function HistoryPage() {
  const { historyItems, quotaInfo, setActivePrediction, removePrediction } = useResearch();
  const [queryText, setQueryText] = useState('');
  const [modelFilter, setModelFilter] = useState('ALL');
  const [sortOrder, setSortOrder] = useState('newest');
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const base = historyItems.filter((item) => {
      const matchesText = `${item.title} ${item.modelName}`
        .toLowerCase()
        .includes(queryText.toLowerCase());
      const matchesModel = modelFilter === 'ALL' || item.modelName === modelFilter;
      return matchesText && matchesModel;
    });
    return [...base].sort((a, b) => {
      if (sortOrder === 'title') return (a.title || '').localeCompare(b.title || '');
      const da = new Date(a.createdAtIso || 0).getTime();
      const db = new Date(b.createdAtIso || 0).getTime();
      return sortOrder === 'oldest' ? da - db : db - da;
    });
  }, [historyItems, queryText, modelFilter, sortOrder]);

  async function handleDelete(id) {
    setError('');
    try {
      await removePrediction(id);
    } catch (err) {
      setError(err.message || 'Unable to delete prediction run.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Prediction History</h1>
          <p className="text-sm text-slate-400">
            Saved runs in Cloud Firestore ({historyItems.length} / {quotaInfo?.max_saved_predictions ?? 10} cloud slots used).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              aria-label="Search prediction history"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search title or model..."
              className="pl-8 pr-3 py-2 rounded-xl bg-[#0B1528] border border-slate-700/80 text-xs text-white"
            />
          </div>
          <select
            aria-label="Filter history by model"
            value={modelFilter}
            onChange={(e) => setModelFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#0B1528] border border-slate-700/80 text-xs text-white"
          >
            <option value="ALL">All Models</option>
            {[
              'LightGBM',
              'RandomForest',
              'CatBoost',
              'XGBoost',
              'DecisionTree',
              'NeuralNetwork',
              'LogisticRegression_TTR',
            ].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort prediction history"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#0B1528] border border-slate-700/80 text-xs text-white"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="title">Title A–Z</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      {filtered.length === 0 ? (
        <ScientificGlassPanel className="p-8 text-center space-y-3">
          <History className="w-8 h-8 text-teal-400 mx-auto" />
          <p className="text-sm text-slate-400">No matching prediction runs found.</p>
          <Link to="/predict" className="inline-block">
            <GradientButton>Run Formulation Prediction</GradientButton>
          </Link>
        </ScientificGlassPanel>
      ) : (
        <ScientificGlassPanel className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums min-w-[680px]">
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
                    <span className="px-2.5 py-1 rounded-full bg-teal-500/15 border border-teal-500/30 text-cyan-300 font-medium">
                      {item.modelName}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-300">{item.response?.predictions?.length ?? 0}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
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
                        PDF
                      </Link>
                      <button
                        type="button"
                        aria-label={`Export CSV for ${item.title}`}
                        onClick={() => exportPredictionCsv(item)}
                        className="text-emerald-400 hover:text-emerald-300 cursor-pointer"
                        title="Export CSV"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${item.title}`}
                        onClick={() => handleDelete(item.id)}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                        title="Delete run"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScientificGlassPanel>
      )}
    </div>
  );
}
