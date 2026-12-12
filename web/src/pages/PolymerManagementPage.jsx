import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Database, Plus, Trash2 } from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import { GlassCard, GradientButton } from '../components/ui/PolyDrugUI';

export default function PolymerManagementPage() {
  const { referenceData, customPolymers, saveCustomPolymer, removeCustomPolymer, setDraftFormulation } =
    useResearch();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    label: '',
    Polymer_MW: '45.0',
    LA_GA: '1.0',
  });

  async function handleAdd(e) {
    e.preventDefault();
    await saveCustomPolymer({
      label: form.label || `Custom PLGA (${form.Polymer_MW} kDa)`,
      Polymer_MW: Number(form.Polymer_MW),
      LA_GA: Number(form.LA_GA),
    });
    setForm({ ...form, label: '' });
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
        <h1 className="text-2xl font-bold text-white">Polymer Management</h1>
        <p className="text-sm text-slate-400">
          PLGA copolymer specifications (validated domain covers LA:GA ratios from 1.0 [50:50] to 5.67 [85:15]).
        </p>
      </div>

      <GlassCard className="p-6">
        <form onSubmit={handleAdd} className="grid sm:grid-cols-4 gap-4 items-end">
          <div className="sm:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Polymer Grade Label</label>
            <input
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
                type="number"
                step="any"
                required
                value={form.Polymer_MW}
                onChange={(e) => setForm({ ...form, Polymer_MW: e.target.value })}
                className="w-full px-2.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
              />
              <input
                type="number"
                step="any"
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
      </GlassCard>

      {customPolymers.length > 0 && (
        <GlassCard className="p-6 space-y-3">
          <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
            Saved Custom PLGA Grades ({customPolymers.length})
          </h2>
          <div className="grid md:grid-cols-3 gap-3">
            {customPolymers.map((p) => (
              <div
                key={p.id}
                className="p-4 rounded-xl bg-[#070F20] border border-slate-800 flex items-center justify-between"
              >
                <div>
                  <div className="text-sm font-semibold text-white">{p.label}</div>
                  <div className="text-xs text-slate-400 tabular-nums">
                    MW {p.Polymer_MW} kDa | LA:GA {p.LA_GA}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => applyPolymer(p)}
                    className="text-xs text-cyan-400 hover:underline font-semibold cursor-pointer"
                  >
                    Use
                  </button>
                  <button
                    onClick={() => removeCustomPolymer(p.id)}
                    className="text-slate-500 hover:text-rose-400 cursor-pointer"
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
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-cyan-400" />
          <h2 className="text-base font-semibold text-white">
            Reference PLGA Specifications ({referenceData?.polymers?.length ?? 0})
          </h2>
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
              {(referenceData?.polymers || []).slice(0, 30).map((p) => (
                <tr key={p.id} className="hover:bg-slate-800/30">
                  <td className="py-2.5 pr-4 text-white font-medium">{p.label}</td>
                  <td className="py-2.5 pr-4">{p.LA_GA}</td>
                  <td className="py-2.5 pr-4">{p.Polymer_MW}</td>
                  <td className="py-2.5 pr-4 text-cyan-300">{p.formulation_count}</td>
                  <td className="py-2.5 pr-4">{p.median_particle_size.toFixed(2)}</td>
                  <td className="py-2.5">
                    <button
                      onClick={() => applyPolymer(p)}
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
