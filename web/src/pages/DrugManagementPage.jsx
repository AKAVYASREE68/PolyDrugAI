import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Beaker, Plus, Search, Trash2 } from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import { GlassCard, GradientButton } from '../components/ui/PolyDrugUI';

export default function DrugManagementPage() {
  const { referenceData, customDrugs, saveCustomDrug, removeCustomDrug, setDraftFormulation } =
    useResearch();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    label: '',
    Drug_MW: '392.47',
    Drug_TPSA: '94.83',
    Number_of_Heteroatoms: '6',
    Drug_LogP: '1.90',
  });

  const refDrugs = (referenceData?.drugs || []).filter((d) =>
    `${d.label} ${d.Drug_MW}`.toLowerCase().includes(search.toLowerCase())
  );

  async function handleAdd(e) {
    e.preventDefault();
    await saveCustomDrug({
      label: form.label || `Custom Compound (MW ${form.Drug_MW})`,
      Drug_MW: Number(form.Drug_MW),
      Drug_TPSA: Number(form.Drug_TPSA),
      Number_of_Heteroatoms: Number(form.Number_of_Heteroatoms),
      Drug_LogP: Number(form.Drug_LogP),
    });
    setForm({ ...form, label: '' });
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
        <h1 className="text-2xl font-bold text-white">Drug Management</h1>
        <p className="text-sm text-slate-400">
          Add custom molecular descriptors to Firestore or load any of the 94 reference drug signatures from standardized_df.pkl.
        </p>
      </div>

      <GlassCard className="p-6">
        <form onSubmit={handleAdd} className="grid sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Compound Name / ID</label>
            <input
              type="text"
              required
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              placeholder="e.g., Hydrophobic Small Molecule"
              className="w-full px-3 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Drug MW (g/mol)</label>
            <input
              type="number"
              step="any"
              required
              value={form.Drug_MW}
              onChange={(e) => setForm({ ...form, Drug_MW: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">TPSA (Å²)</label>
            <input
              type="number"
              step="any"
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
                type="number"
                required
                value={form.Number_of_Heteroatoms}
                onChange={(e) => setForm({ ...form, Number_of_Heteroatoms: e.target.value })}
                className="w-full px-2.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
              />
              <input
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
      </GlassCard>

      {customDrugs.length > 0 && (
        <GlassCard className="p-6 space-y-3">
          <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
            Saved Custom Drugs ({customDrugs.length})
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {customDrugs.map((d) => (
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
                    onClick={() => applyDrugToPredictor(d)}
                    className="text-xs text-cyan-300 hover:underline font-semibold cursor-pointer"
                  >
                    Use in Predictor
                  </button>
                  <button
                    onClick={() => removeCustomDrug(d.id)}
                    className="text-slate-500 hover:text-rose-400 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      <GlassCard className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Beaker className="w-4 h-4 text-cyan-400" />
            <h2 className="text-base font-semibold text-white">
              Reference Drugs from standardized_df.pkl ({refDrugs.length})
            </h2>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by MW or index..."
              className="pl-8 pr-3 py-1.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-xs text-white"
            />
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
              {refDrugs.slice(0, 30).map((d) => (
                <tr key={d.id} className="hover:bg-slate-800/30">
                  <td className="py-2.5 pr-4 text-white font-medium">{d.label}</td>
                  <td className="py-2.5 pr-4">{d.Drug_MW.toFixed(3)}</td>
                  <td className="py-2.5 pr-4">{d.Drug_TPSA.toFixed(2)}</td>
                  <td className="py-2.5 pr-4">{d.Number_of_Heteroatoms}</td>
                  <td className="py-2.5 pr-4">{d.Drug_LogP.toFixed(4)}</td>
                  <td className="py-2.5 pr-4 text-cyan-300">{d.formulation_count}</td>
                  <td className="py-2.5">
                    <button
                      onClick={() => applyDrugToPredictor(d)}
                      className="text-cyan-400 hover:underline font-semibold cursor-pointer"
                    >
                      Load into Predictor
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
