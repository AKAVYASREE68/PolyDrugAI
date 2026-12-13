import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Database, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useResearch } from '../context/ResearchContext';
import ScientificGlassPanel from '../components/scientific/ScientificGlassPanel';
import { GradientButton } from '../components/ui/PolyDrugUI';

const PAGE_SIZE = 15;

export default function PolymerManagementPage() {
  const { user, isAdmin } = useAuth();
  const { referenceData, customPolymers, saveCustomPolymer, removeCustomPolymer, setDraftFormulation } =
    useResearch();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState(null);
  const [form, setForm] = useState({
    label: '',
    Polymer_MW: '45.0',
    LA_GA: '1.0',
  });

  const filteredPolymers = useMemo(
    () =>
      (referenceData?.polymers || []).filter((p) =>
        `${p.label} ${p.LA_GA} ${p.Polymer_MW}`.toLowerCase().includes(search.toLowerCase())
      ),
    [referenceData, search]
  );

  const totalPages = Math.max(1, Math.ceil(filteredPolymers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredPolymers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  async function handleAdd(e) {
    e.preventDefault();
    setNotice(null);
    try {
      await saveCustomPolymer({
        label: form.label || `Custom PLGA (${form.Polymer_MW} kDa)`,
        Polymer_MW: Number(form.Polymer_MW),
        LA_GA: Number(form.LA_GA),
      });
      setForm({ ...form, label: '' });
      setNotice({ type: 'success', text: 'Custom PLGA specification saved to Firestore.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to save custom polymer.' });
    }
  }

  async function handleDelete(id) {
    setNotice(null);
    try {
      await removeCustomPolymer(id);
      setNotice({ type: 'success', text: 'Removed custom polymer grade.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to delete polymer grade.' });
    }
  }

  function applyPolymer(p) {
    setDraftFormulation((prev) => ({
      ...(prev || {}),
      polymerOverride: {
        Polymer_MW: p.Polymer_MW,
        LA_GA: p.LA_GA,
      },
    }));
    navigate('/predict');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Polymer Catalog Management</h1>
        <p className="text-sm text-slate-400">
          PLGA copolymer specifications (validated domain covers LA:GA ratios from 1.0 [50:50] to 5.67 [85:15]).
        </p>
      </div>

      {notice && (
        <div
          className={`p-3 rounded-xl border text-xs ${
            notice.type === 'success'
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      <ScientificGlassPanel className="p-6">
        <form onSubmit={handleAdd} className="grid sm:grid-cols-4 gap-4 items-end">
          <div className="sm:col-span-2">
            <label htmlFor="poly-label" className="block text-xs text-slate-400 mb-1">
              Polymer Grade Label
            </label>
            <input
              id="poly-label"
              type="text"
              required
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              placeholder="e.g., Resomer RG 504 (50:50)"
              className="w-full px-3 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Polymer MW (kDa) / LA:GA</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                aria-label="Polymer Molecular Weight kDa"
                type="number"
                step="any"
                min="0.1"
                required
                value={form.Polymer_MW}
                onChange={(e) => setForm({ ...form, Polymer_MW: e.target.value })}
                className="w-full px-2.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
              />
              <input
                aria-label="PLGA LA:GA ratio"
                type="number"
                step="any"
                min="0.1"
                required
                value={form.LA_GA}
                onChange={(e) => setForm({ ...form, LA_GA: e.target.value })}
                className="w-full px-2.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
              />
            </div>
          </div>
          <GradientButton type="submit" className="w-full py-2.5">
            <Plus className="w-4 h-4" /> Add Polymer
          </GradientButton>
        </form>
      </ScientificGlassPanel>

      {customPolymers.length > 0 && (
        <ScientificGlassPanel className="p-6 space-y-3">
          <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
            Saved Custom PLGA Grades ({customPolymers.length})
          </h2>
          <div className="grid md:grid-cols-3 gap-3">
            {customPolymers.map((p) => {
              const canDelete = p.ownerUid === user?.uid || isAdmin;
              return (
                <div
                  key={p.id}
                  className="p-4 rounded-xl bg-[#070F20] border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{p.label}</div>
                    <div className="text-xs text-slate-400 tabular-nums">
                      MW {p.Polymer_MW} kDa | LA:GA {p.LA_GA}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => applyPolymer(p)}
                      className="text-xs text-cyan-400 hover:underline font-semibold cursor-pointer"
                    >
                      Use
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        aria-label={`Delete ${p.label}`}
                        onClick={() => handleDelete(p.id)}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </ScientificGlassPanel>
      )}

      <ScientificGlassPanel className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-teal-400" />
            <h2 className="text-base font-semibold text-white">
              Reference PLGA Specifications ({filteredPolymers.length})
            </h2>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              aria-label="Filter polymer specifications"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Filter ratio (e.g. 75:25) or MW..."
              className="pl-8 pr-3 py-1.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-xs text-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2.5 pr-4">PLGA Grade</th>
                <th className="py-2.5 pr-4">LA:GA Ratio</th>
                <th className="py-2.5 pr-4">Polymer MW (kDa)</th>
                <th className="py-2.5 pr-4">Formulations</th>
                <th className="py-2.5 pr-4">Median Particle Size (µm)</th>
                <th className="py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {pageItems.map((p) => (
                <tr key={p.id} className="hover:bg-slate-800/30">
                  <td className="py-2.5 pr-4 text-white font-medium">{p.label}</td>
                  <td className="py-2.5 pr-4">{p.LA_GA}</td>
                  <td className="py-2.5 pr-4">{p.Polymer_MW}</td>
                  <td className="py-2.5 pr-4 text-cyan-300">{p.formulation_count}</td>
                  <td className="py-2.5 pr-4">{p.median_particle_size.toFixed(2)}</td>
                  <td className="py-2.5">
                    <button
                      type="button"
                      onClick={() => applyPolymer(p)}
                      className="text-cyan-400 hover:underline font-semibold cursor-pointer"
                    >
                      Load into Wizard
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400 pt-2">
          <span>
            Showing {filteredPolymers.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filteredPolymers.length)} of {filteredPolymers.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous polymer page"
              className="p-1.5 rounded-lg bg-[#070F20] border border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span>
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next polymer page"
              className="p-1.5 rounded-lg bg-[#070F20] border border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </ScientificGlassPanel>
    </div>
  );
}
