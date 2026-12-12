import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Cloud,
  Cpu,
  FileText,
  History,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { useResearch } from '../context/ResearchContext';
import {
  DomainAlert,
  GlassCard,
  GradientButton,
  MicroparticleVisual,
  PolyDrugLogo,
} from '../components/ui/PolyDrugUI';

export default function LandingPage() {
  const { modelsInfo, referenceData } = useResearch();

  const features = [
    { icon: Cpu, text: '7 Preserved Machine Learning Models (Ablation C)' },
    { icon: Layers, text: '212-Feature Formulation & PK Parameter Pipeline' },
    { icon: BarChart3, text: 'Interactive Model Comparison & Release Curves' },
    { icon: History, text: 'Researcher Prediction History & Catalog' },
    { icon: FileText, text: 'Downloadable Scientific PDF Reports' },
    { icon: Cloud, text: 'Firebase Auth, Firestore & Storage Ready' },
  ];

  return (
    <div className="min-h-screen bg-[#050B18] text-slate-100 science-grid">
      <header className="border-b border-cyan-500/15 bg-[#081124]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-18 flex items-center justify-between">
          <PolyDrugLogo size={38} subtitle="Polymer–Drug Conjugate & Controlled Release" />
          <div className="flex items-center gap-3 text-sm">
            <Link to="/login" className="text-slate-300 hover:text-white px-3 py-2 font-medium">
              Sign In
            </Link>
            <Link to="/register">
              <GradientButton>Create Account</GradientButton>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-14 space-y-12">
        <section className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-400/35 text-cyan-300 text-xs font-semibold">
              Pharmaceutical ML Research Platform • PLGA Microparticles
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight text-white">
              <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400 bg-clip-text text-transparent">
                AI-Powered
              </span>{' '}
              Drug Release Prediction
            </h1>
            <p className="text-slate-300 text-lg leading-relaxed max-w-2xl">
              Intelligent Polymer–Drug Conjugate Analytics and Controlled Drug Release Prediction System powered by preserved Ablation C models from{' '}
              <code className="text-cyan-300 text-sm">Pharmaceutical-ML-lab</code>.
            </p>

            <div className="flex flex-wrap gap-4 pt-1">
              <Link to="/dashboard">
                <GradientButton className="px-6 py-3 rounded-xl text-base">
                  Open Research Dashboard <ArrowRight className="w-4 h-4" />
                </GradientButton>
              </Link>
              <Link
                to="/predict"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0B1528] border border-cyan-500/30 hover:border-cyan-400 text-white font-semibold transition"
              >
                Start New Prediction
              </Link>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-4">
              {features.map(({ icon: Icon, text }) => (
                <div
                  key={text}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#0B1528]/80 border border-slate-800/80 text-xs text-slate-200"
                >
                  <Icon className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <GlassCard className="p-6 space-y-5 relative overflow-hidden">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs uppercase tracking-wider text-cyan-400 font-semibold">
                    Verified Dataset &amp; Model Card
                  </div>
                  <h2 className="text-xl font-bold text-white">PLGA Microparticles</h2>
                  <p className="text-xs text-slate-400">
                    Default Predictor: <span className="text-cyan-300 font-semibold">{modelsInfo?.default_model || 'LightGBM'}</span>
                  </p>
                </div>
                <MicroparticleVisual />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-[#070F20] border border-slate-800">
                  <div className="text-2xl font-bold text-white tabular-nums">
                    {referenceData?.summary?.unique_formulations ?? 347}
                  </div>
                  <div className="text-xs text-slate-400">PLGA Formulations</div>
                </div>
                <div className="p-4 rounded-xl bg-[#070F20] border border-slate-800">
                  <div className="text-2xl font-bold text-cyan-300 tabular-nums">
                    {referenceData?.summary?.ablation_c_rows_gt_1d ?? 4410}
                  </div>
                  <div className="text-xs text-slate-400">Points (&gt; 1.0 day)</div>
                </div>
                <div className="p-4 rounded-xl bg-[#070F20] border border-slate-800">
                  <div className="text-2xl font-bold text-violet-300 tabular-nums">7</div>
                  <div className="text-xs text-slate-400">Trained Models</div>
                </div>
                <div className="p-4 rounded-xl bg-[#070F20] border border-slate-800">
                  <div className="text-2xl font-bold text-emerald-400 tabular-nums">0.129</div>
                  <div className="text-xs text-slate-400">LightGBM Hold-out MAE</div>
                </div>
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <div className="text-xs font-semibold text-cyan-300 uppercase tracking-wider mb-3">
                Platform Architecture Stack
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                {[
                  ['React', 'Web + Vite'],
                  ['Python', 'Flask ML API'],
                  ['Firebase', 'Auth & DB'],
                  ['Kotlin', 'Native Android'],
                ].map(([title, sub]) => (
                  <div key={title} className="p-2.5 rounded-xl bg-[#070F20] border border-slate-800">
                    <div className="font-semibold text-white">{title}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{sub}</div>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </section>

        <DomainAlert title="Scientific Applicability & Upstream Attribution">
          <p>
            Models strictly predict cumulative drug release fraction (0–1) from PLGA microparticles (LA:GA 1.0–5.67) at <code className="text-cyan-300">Time &gt; 1.0</code> day. Original models and <code className="text-cyan-300">standardized_df.pkl</code> preserved untouched from{' '}
            <code className="text-cyan-300">Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI</code> (commit <code className="text-cyan-300">e04529e</code>).
          </p>
        </DomainAlert>
      </main>
    </div>
  );
}
