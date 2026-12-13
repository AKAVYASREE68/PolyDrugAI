import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Beaker, ChevronLeft, ChevronRight, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useResearch } from '../context/ResearchContext';
import ScientificGlassPanel from '../components/scientific/ScientificGlassPanel';
import { GradientButton } from '../components/ui/PolyDrugUI';

const PAGE_SIZE = 15;

export default function DrugManagementPage() {
  const { user, isAdmin } = useAuth();
  const { referenceData, customDrugs, saveCustomDrug, removeCustomDrug, setDraftFormulation } =
    useResearch();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('formulations');
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState(null);
  const [form, setForm] = useState({
    label: '',
    Drug_MW: '392.47',
    Drug_TPSA: '94.83',
    Number_of_Heteroatoms: '6',
    Drug_LogP: '1.90',
  });

  const refDrugs = useMemo(() => {
    const filtered = (referenceData?.drugs || []).filter((d) =>
      `${d.label} ${d.Drug_MW} ${d.Drug_LogP}`.toLowerCase().includes(search.toLowerCase())
    );
    return [...filtered].sort((a, b) => {
      if (sortBy === 'mw_asc') return a.Drug_MW - b.Drug_MW;
      if (sortBy === 'mw_desc') return b.Drug_MW - a.Drug_MW;
      return (b.formulation_count || 0) - (a.formulation_count || 0);
    });
  }, [referenceData, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(refDrugs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = refDrugs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  async function handleAdd(e) {
    e.preventDefault();
    setNotice(null);
    try {
      await saveCustomDrug({
        label: form.label || `Custom Compound (MW ${form.Drug_MW})`,
        Drug_MW: Number(form.Drug_MW),
        Drug_TPSA: Number(form.Drug_TPSA),
        Number_of_Heteroatoms: Number(form.Number_of_Heteroatoms),
        Drug_LogP: Number(form.Drug_LogP),
      });
      setForm({ ...form, label: '' });
      setNotice({ type: 'success', text: 'Custom drug saved to Firestore catalog.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to save custom drug.' });
    }
  }

  async function handleDelete(id) {
    setNotice(null);
    try {
      await removeCustomDrug(id);
      setNotice({ type: 'success', text: 'Removed custom drug entry.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to delete drug entry.' });
    }
  }

  function applyDrugToPredictor(drug) {
    setDraftFormulation((prev) => ({
      ...(prev || {}),
      drugOverride: {
        Drug_MW: drug.Drug_MW,
        Drug_TPSA: drug.Drug_TPSA,
        Number_of_Heteroatoms: drug.Number_of_Heteroatoms,
        Drug_LogP: drug.Drug_LogP,
      },
    }));
    navigate('/predict');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Drug Catalog Management</h1>
        <p className="text-sm text-slate-400">
          Add custom molecular descriptors to Firestore or search/paginate all 94 reference drug signatures from standardized_df.pkl.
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
        <form onSubmit={handleAdd} className="grid sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          <div className="lg:col-span-2">
            <label htmlFor="drug-label" className="block text-xs text-slate-400 mb-1">
              Compound Name / ID
            </label>
            <input
              id="drug-label"
              type="text"
              required
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              placeholder="e.g., Hydrophobic Small Molecule"
              className="w-full px-3 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="drug-mw" className="block text-xs text-slate-400 mb-1">
              Drug MW (g/mol)
            </label>
            <input
              id="drug-mw"
              type="number"
              step="any"
              min="0.1"
              required
              value={form.Drug_MW}
              onChange={(e) => setForm({ ...form, Drug_MW: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="drug-tpsa" className="block text-xs text-slate-400 mb-1">
              TPSA (Å²)
            </label>
            <input
              id="drug-tpsa"
              type="number"
              step="any"
              min="0"
              required
              value={form.Drug_TPSA}
              onChange={(e) => setForm({ ...form, Drug_TPSA: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Heteroatoms / LogP</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                aria-label="Number of Heteroatoms"
                type="number"
                min="0"
                required
                value={form.Number_of_Heteroatoms}
                onChange={(e) => setForm({ ...form, Number_of_Heteroatoms: e.target.value })}
                className="w-full px-2.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
              />
              <input
                aria-label="Drug LogP"
                type="number"
                step="any"
                required
                value={form.Drug_LogP}
                onChange={(e) => setForm({ ...form, Drug_LogP: e.target.value })}
                className="w-full px-2.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
              />
            </div>
          </div>
          <GradientButton type="submit" className="w-full py-2.5">
            <Plus className="w-4 h-4" /> Add Drug
          </GradientButton>
        </form>
      </ScientificGlassPanel>

      {customDrugs.length > 0 && (
        <ScientificGlassPanel className="p-6 space-y-3">
          <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
            Saved Custom Drugs ({customDrugs.length})
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {customDrugs.map((d) => {
              const canDelete = d.ownerUid === user?.uid || isAdmin;
              return (
                <div
                  key={d.id}
                  className="p-4 rounded-xl bg-[#070F20] border border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-white text-sm">{d.label}</div>
                    <div className="text-xs text-slate-400 mt-1 tabular-nums">
                      MW {d.Drug_MW} | TPSA {d.Drug_TPSA} | Het {d.Number_of_Heteroatoms} | LogP {d.Drug_LogP}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => applyDrugToPredictor(d)}
                      className="text-xs text-cyan-300 hover:underline font-semibold cursor-pointer"
                    >
                      Use in Wizard
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        aria-label={`Delete ${d.label}`}
                        onClick={() => handleDelete(d.id)}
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
            <Beaker className="w-4 h-4 text-teal-400" />
            <h2 className="text-base font-semibold text-white">
              Reference Drugs ({refDrugs.length})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                aria-label="Filter reference drugs"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter by MW or index..."
                className="pl-8 pr-3 py-1.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-xs text-white"
              />
            </div>
            <select
              aria-label="Sort reference drugs"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-xs text-white"
            >
              <option value="formulations">Most Formulations</option>
              <option value="mw_asc">MW Ascending</option>
              <option value="mw_desc">MW Descending</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2.5 pr-4">Reference Signature</th>
                <th className="py-2.5 pr-4">MW (g/mol)</th>
                <th className="py-2.5 pr-4">TPSA (Å²)</th>
                <th className="py-2.5 pr-4">Heteroatoms</th>
                <th className="py-2.5 pr-4">LogP</th>
                <th className="py-2.5 pr-4">Formulations</th>
                <th className="py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {pageItems.map((d) => (
                <tr key={d.id} className="hover:bg-slate-800/30">
                  <td className="py-2.5 pr-4 text-white font-medium">{d.label}</td>
                  <td className="py-2.5 pr-4">{d.Drug_MW.toFixed(3)}</td>
                  <td className="py-2.5 pr-4">{d.Drug_TPSA.toFixed(2)}</td>
                  <td className="py-2.5 pr-4">{d.Number_of_Heteroatoms}</td>
                  <td className="py-2.5 pr-4">{d.Drug_LogP.toFixed(4)}</td>
                  <td className="py-2.5 pr-4 text-cyan-300">{d.formulation_count}</td>
                  <td className="py-2.5">
                    <button
                      type="button"
                      onClick={() => applyDrugToPredictor(d)}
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
            Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, refDrugs.length)} of{' '}
            {refDrugs.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous drug page"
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
              aria-label="Next drug page"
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
