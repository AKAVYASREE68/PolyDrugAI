import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Lock, Mail, User } from 'lucide-react';
import { formatFirebaseAuthError, useAuth } from '../context/AuthContext';
import ThemeSelector from '../components/scientific/ThemeSelector';
import { GlassCard, GradientButton, PolyDrugLogo } from '../components/ui/PolyDrugUI';

export default function RegisterPage() {
  const {
    user,
    loading,
    authError,
    clearAuthError,
    configureAuthPersistence,
    googleAuthPending,
    register,
    loginWithGoogle,
    isFirebaseConfigured,
  } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [institution, setInstitution] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    configureAuthPersistence(true);
  }, [configureAuthPersistence]);

  useEffect(() => {
    if (!loading && user) {
      navigate('/dashboard', { replace: true });
    }
  }, [loading, user, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    clearAuthError();
    setSubmitting(true);
    try {
      await register({ email, password, displayName, institution });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err, 'Registration failed.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignup() {
    if (submitting || googleAuthPending) return;
    setError('');
    clearAuthError();
    setSubmitting(true);
    try {
      const signedUser = await loginWithGoogle();
      if (signedUser) navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err, 'Google sign-up failed.'));
    } finally {
      setSubmitting(false);
    }
  }

  const displayError = error || authError;

  return (
    <div className="min-h-screen bg-[#050B18] science-grid flex flex-col justify-between p-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link to="/">
          <PolyDrugLogo size={38} subtitle="Researcher Onboarding" />
        </Link>
        <ThemeSelector compact />
      </div>

      <div className="w-full max-w-md mx-auto my-8 space-y-6">
        <GlassCard className="p-8 space-y-5">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-bold text-white">Create Free Researcher Account</h1>
            <p className="text-xs text-slate-400">
              Unlocks all 7 ML models, custom formulations, cloud history (10 runs), &amp; PDF exports.
            </p>
          </div>

          {!isFirebaseConfigured && (
            <div className="p-3 rounded-xl bg-amber-950/45 border border-amber-500/35 text-xs text-amber-100">
              Configure Firebase keys in <code>web/.env</code> or Netlify Site Settings to enable cloud registration.
            </div>
          )}

          {displayError && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
              {displayError}
            </div>
          )}

          <button
            type="button"
            disabled={submitting || googleAuthPending || loading || !isFirebaseConfigured}
            onClick={handleGoogleSignup}
            className="w-full py-2.5 px-4 rounded-xl bg-[#070F20] hover:border-teal-400/60 border border-slate-700/80 text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition cursor-pointer disabled:opacity-50"
          >
            {googleAuthPending ? 'Connecting to Google...' : 'Continue with Google'}
          </button>

          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <div className="flex-1 h-px bg-slate-800" />
            <span>or register with email</span>
            <div className="flex-1 h-px bg-slate-800" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-teal-400/80 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Dr. A. Researcher"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-teal-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Institution / Lab</label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-teal-400/80 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="Pharmaceutical Formulation Lab"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-teal-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-teal-400/80 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="researcher@lab.edu"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-teal-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password (6+ chars)</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-teal-400/80 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-teal-400"
                />
              </div>
            </div>

            <GradientButton type="submit" disabled={submitting} className="w-full py-3">
              {submitting ? 'Creating Account...' : 'Register Researcher Account'}
            </GradientButton>
          </form>

          <p className="text-center text-xs text-slate-400">
            Already registered?{' '}
            <Link to="/login" className="text-cyan-400 hover:underline font-semibold">
              Sign In
            </Link>
          </p>
        </GlassCard>
      </div>

      <div className="text-center text-[11px] text-slate-500">
        New accounts default safely to role: researcher · tier: free
      </div>
    </div>
  );
}
