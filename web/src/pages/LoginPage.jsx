import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GlassCard, GradientButton, PolyDrugLogo } from '../components/ui/PolyDrugUI';

export default function LoginPage() {
  const { login, isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#050B18] science-grid flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link to="/">
            <PolyDrugLogo size={44} subtitle="Controlled Drug Release Analytics" />
          </Link>
        </div>

        <GlassCard className="p-8 space-y-6">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-bold text-white">Welcome Back</h1>
            <p className="text-sm text-slate-400">Sign in to your research workspace</p>
          </div>

          {!isFirebaseConfigured && (
            <div className="p-3.5 rounded-xl bg-amber-950/45 border border-amber-500/35 text-xs text-amber-100 space-y-2">
              <p>
                Firebase credentials are not set in <code>web/.env</code> yet. Configure Firebase Auth or continue directly into the local Flask ML workspace.
              </p>
              <Link
                to="/dashboard"
                className="inline-block px-3 py-1.5 rounded-lg pd-gradient-btn text-white font-semibold"
              >
                Continue to Research Workspace
              </Link>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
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
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-cyan-400/80 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-cyan-300"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="accent-cyan-400"
                />
                Remember me
              </label>
              <Link to="/" className="text-cyan-400 hover:underline">
                Back to overview
              </Link>
            </div>

            <GradientButton type="submit" disabled={submitting} className="w-full py-3">
              {submitting ? 'Signing In...' : 'Sign In'}
            </GradientButton>
          </form>

          <p className="text-xs text-center text-slate-400">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="text-cyan-400 hover:underline font-semibold">
              Sign Up
            </Link>
          </p>
        </GlassCard>
      </div>
    </div>
  );
}
