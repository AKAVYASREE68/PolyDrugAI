import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GlassCard, GradientButton, PolyDrugLogo } from '../components/ui/PolyDrugUI';

export default function RegisterPage() {
  const { register, isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [institution, setInstitution] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({ email, password, displayName, institution });
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#050B18] science-grid flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link to="/">
            <PolyDrugLogo size={44} subtitle="Researcher Onboarding" />
          </Link>
        </div>

        <GlassCard className="p-8 space-y-6">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-bold text-white">Create Researcher Account</h1>
            <p className="text-xs text-slate-400">
              Enforces <code className="text-cyan-300">role: &quot;researcher&quot;</code> via Firestore security rules.
            </p>
          </div>

          {!isFirebaseConfigured && (
            <div className="p-3 rounded-xl bg-amber-950/45 border border-amber-500/35 text-xs text-amber-100">
              Configure Firebase keys in <code>web/.env</code> to enable cloud account creation.
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-cyan-400/80 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Dr. A. Researcher"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Institution / Lab</label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-cyan-400/80 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="Pharmaceutical Formulation Lab"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-cyan-400/80 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="researcher@lab.edu"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password (min 6 chars)</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-cyan-400/80 absolute left-3.5 top-3" />
                <input
                  type="password"
                  minLength={6}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <GradientButton type="submit" disabled={submitting} className="w-full py-3">
              {submitting ? 'Creating Account...' : 'Create Account'}
            </GradientButton>
          </form>

          <p className="text-xs text-center text-slate-400">
            Already registered?{' '}
            <Link to="/login" className="text-cyan-400 hover:underline font-semibold">
              Sign In
            </Link>
          </p>
        </GlassCard>
      </div>
    </div>
  );
}
