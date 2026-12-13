import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Compass, Eye, EyeOff, KeyRound, Lock, Mail } from 'lucide-react';
import { formatFirebaseAuthError, useAuth } from '../context/AuthContext';
import { missingFirebaseEnvKeys } from '../services/firebase';
import ThemeSelector from '../components/scientific/ThemeSelector';
import { GlassCard, GradientButton, PolyDrugLogo } from '../components/ui/PolyDrugUI';

export default function LoginPage() {
  const {
    user,
    loading,
    authError,
    clearAuthError,
    configureAuthPersistence,
    googleAuthPending,
    login,
    loginWithGoogle,
    resetPassword,
    enterGuestMode,
    isFirebaseConfigured,
  } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    configureAuthPersistence(rememberMe);
  }, [rememberMe, configureAuthPersistence]);

  useEffect(() => {
    if (!loading && user) {
      navigate('/dashboard', { replace: true });
    }
  }, [loading, user, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    clearAuthError();
    setNotice(null);
    setSubmitting(true);
    try {
      await login(email, password, rememberMe);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err, 'Sign in failed.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    if (submitting || googleAuthPending) return;
    setError('');
    clearAuthError();
    setNotice(null);
    setSubmitting(true);
    try {
      const signedUser = await loginWithGoogle();
      if (signedUser) {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setError(formatFirebaseAuthError(err, 'Google sign-in failed.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePasswordReset(e) {
    e.preventDefault();
    setError('');
    clearAuthError();
    setNotice(null);
    try {
      await resetPassword(resetEmail || email);
      setNotice('Password reset instructions sent if the account exists in Firebase Auth.');
      setShowReset(false);
    } catch (err) {
      setError(formatFirebaseAuthError(err, 'Unable to send password reset email.'));
    }
  }

  const displayError = error || authError;

  function handleGuestExplorer() {
    enterGuestMode();
    navigate('/predict');
  }

  return (
    <div className="min-h-screen bg-[#050B18] science-grid flex flex-col justify-between p-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link to="/">
          <PolyDrugLogo size={38} subtitle="Controlled Drug Release Analytics" />
        </Link>
        <ThemeSelector compact />
      </div>

      <div className="w-full max-w-md mx-auto my-8 space-y-5">
        <GlassCard className="p-8 space-y-5">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-bold text-white">Researcher Workspace</h1>
            <p className="text-sm text-slate-400">
              Sign in for all 7 ML models, cloud history, and PDF exports
            </p>
          </div>

          {!isFirebaseConfigured && (
            <div className="p-3.5 rounded-xl bg-amber-950/45 border border-amber-500/35 text-xs text-amber-100 space-y-2">
              <p>
                Firebase client environment variables are missing from this build (
                <code>{missingFirebaseEnvKeys.join(', ') || 'VITE_FIREBASE_*'}</code>). Configure them in Netlify Site Settings (or local <code>web/.env</code>) and redeploy.
              </p>
            </div>
          )}

          {displayError && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
              {displayError}
            </div>
          )}

          {notice && (
            <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200">
              {notice}
            </div>
          )}

          {/* Google Sign-In */}
          <button
            type="button"
            disabled={submitting || googleAuthPending || loading || !isFirebaseConfigured}
            onClick={handleGoogleLogin}
            className="w-full py-2.5 px-4 rounded-xl bg-[#070F20] hover:border-teal-400/60 border border-slate-700/80 text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition cursor-pointer disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            {googleAuthPending ? 'Connecting to Google...' : 'Continue with Google'}
          </button>

          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <div className="flex-1 h-px bg-slate-800" />
            <span>or sign in with email</span>
            <div className="flex-1 h-px bg-slate-800" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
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
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-teal-400/80 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-teal-400"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-cyan-300 cursor-pointer"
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
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setRememberMe(checked);
                    configureAuthPersistence(checked);
                  }}
                  className="accent-teal-400"
                />
                Remember me
              </label>
              <button
                type="button"
                onClick={() => {
                  setResetEmail(email);
                  setShowReset((v) => !v);
                }}
                className="text-cyan-400 hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>

            <GradientButton type="submit" disabled={submitting} className="w-full py-3">
              {submitting ? 'Signing In...' : 'Sign In'}
            </GradientButton>
          </form>

          {showReset && (
            <form
              onSubmit={handlePasswordReset}
              className="p-3.5 rounded-xl bg-[#070F20] border border-slate-700/80 space-y-2.5"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                <KeyRound className="w-3.5 h-3.5" /> Reset Password
              </div>
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="Enter registered email"
                className="w-full px-3 py-2 rounded-lg bg-[#050B18] border border-slate-700 text-xs text-white"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-teal-500/20 border border-teal-400/40 text-teal-200 text-xs font-semibold cursor-pointer"
              >
                Send Password Reset Email
              </button>
            </form>
          )}

          {/* Guest Explorer CTA */}
          <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
            <button
              type="button"
              onClick={handleGuestExplorer}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              Explore as Guest (2 LightGBM preset runs/day)
            </button>
            <p className="text-center text-xs text-slate-400">
              Don&apos;t have a researcher account?{' '}
              <Link to="/register" className="text-cyan-400 hover:underline font-semibold">
                Sign Up Free
              </Link>
            </p>
          </div>
        </GlassCard>
      </div>

      <div className="text-center text-[11px] text-slate-500">
        Scientific ML predictions powered by preserved PLGA Ablation C models
      </div>
    </div>
  );
}
