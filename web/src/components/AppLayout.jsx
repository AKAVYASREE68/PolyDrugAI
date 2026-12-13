import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Beaker,
  Bell,
  Database,
  FileText,
  FlaskConical,
  GitCompare,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useResearch } from '../context/ResearchContext';
import ThemeSelector from './scientific/ThemeSelector';
import { PolyDrugLogo } from './ui/PolyDrugUI';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/predict', label: 'Prediction Wizard', icon: FlaskConical },
  { to: '/visualize', label: 'Release Curves', icon: BarChart3 },
  { to: '/results', label: 'Prediction Results', icon: Activity },
  { to: '/compare', label: 'Model Comparison', icon: GitCompare, authOnly: true },
  { to: '/drugs', label: 'Drug Catalog', icon: Beaker, authOnly: true },
  { to: '/polymers', label: 'Polymer Catalog', icon: Database, authOnly: true },
  { to: '/history', label: 'History', icon: History, authOnly: true },
  { to: '/reports', label: 'Reports (PDF)', icon: FileText, authOnly: true },
  { to: '/profile', label: 'Profile & Settings', icon: User, authOnly: true },
  { to: '/admin', label: 'Admin Dashboard', icon: ShieldCheck, adminOnly: true },
];

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, profile, isAdmin, effectiveTier, logout, isFirebaseConfigured } = useAuth();
  const { health, apiError, apiLoading, firestoreError, quotaInfo, retryBackend } = useResearch();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const displayInitial = (profile?.displayName || user?.email || (user ? 'R' : 'G'))
    .charAt(0)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#050B18] text-slate-100 flex">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Primary Workspace Navigation"
        className={`fixed inset-y-0 left-0 z-40 w-68 bg-[#081124]/95 backdrop-blur-xl border-r border-teal-500/20 transform transition-transform duration-200 lg:static lg:translate-x-0 flex flex-col ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-18 px-5 flex items-center justify-between border-b border-slate-800/80">
          <NavLink to="/" onClick={() => setSidebarOpen(false)}>
            <PolyDrugLogo size={36} subtitle="PLGA Release Analytics" />
          </NavLink>
          <button
            type="button"
            aria-label="Close navigation menu"
            className="lg:hidden text-slate-400 hover:text-white cursor-pointer"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems
            .filter((item) => !item.adminOnly || isAdmin)
            .map(({ to, label, icon: Icon, authOnly }) => {
              const lockedForGuest = Boolean(authOnly && !user);
              return (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      isActive
                        ? 'pd-active-nav text-white shadow-[0_0_16px_rgba(20,184,166,0.14)]'
                        : 'text-slate-300 hover:bg-slate-800/40 hover:text-white'
                    }`
                  }
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0 text-teal-400" />
                    <span className="truncate">{label}</span>
                  </span>
                  {lockedForGuest && (
                    <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" title="Requires free account" />
                  )}
                </NavLink>
              );
            })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-2.5 text-xs bg-[#060D1C]/60">
          <div className="flex items-center justify-between text-slate-400">
            <span>Access Tier</span>
            <span className="px-2 py-0.5 rounded-full bg-teal-500/15 border border-teal-400/35 text-teal-300 font-semibold uppercase text-[10px]">
              {effectiveTier}
            </span>
          </div>
          {quotaInfo && (
            <div className="flex items-center justify-between text-slate-400">
              <span>Daily Runs Left</span>
              <span className="text-cyan-300 font-semibold tabular-nums">
                {quotaInfo.daily_predictions_remaining} / {quotaInfo.daily_prediction_limit}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between text-slate-400">
            <span>ML Engine</span>
            {health ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold tabular-nums">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                {health.models_loaded}/{health.total_models} Ready
              </span>
            ) : (
              <span className="text-amber-400 font-medium">
                {apiLoading ? 'Waking...' : 'Offline'}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Cloud Auth</span>
            <span className={isFirebaseConfigured ? 'text-cyan-300 font-medium' : 'text-amber-300'}>
              {isFirebaseConfigured ? (user ? 'Signed In' : 'Guest Mode') : 'Not Configured'}
            </span>
          </div>
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="w-full mt-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-rose-950/60 hover:text-rose-200 border border-slate-700/80 text-slate-200 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          ) : (
            <NavLink
              to="/login"
              className="w-full mt-1 pd-gradient-btn flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-white font-semibold transition"
            >
              Upgrade / Sign In
            </NavLink>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-18 bg-[#081124]/85 backdrop-blur-xl border-b border-teal-500/20 px-4 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl bg-slate-800/80 text-slate-200 cursor-pointer"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
              <span className="px-2.5 py-1 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300 font-medium">
                Ablation C • PLGA Microparticles
              </span>
              <span className="text-slate-400">Time &gt; 1.0 day</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <ThemeSelector compact />

            {user && (
              <NavLink
                to="/history"
                aria-label="Prediction History"
                title="Prediction History"
                className="p-2 rounded-xl bg-[#0B1528] border border-slate-800 text-slate-300 hover:text-cyan-300 transition"
              >
                <Bell className="w-4 h-4" />
              </NavLink>
            )}

            {user ? (
              <NavLink
                to="/profile"
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0B1528] border border-teal-500/30 hover:border-teal-400/60 transition"
              >
                <span className="h-6 w-6 rounded-full pd-gradient-btn flex items-center justify-center text-white font-bold text-[11px]">
                  {displayInitial}
                </span>
                <span className="text-slate-200 font-medium hidden md:inline">
                  {profile?.displayName || 'Researcher'}
                </span>
                <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300">
                  {profile?.role || 'researcher'}
                </span>
              </NavLink>
            ) : (
              <NavLink
                to="/login"
                className="pd-gradient-btn px-4 py-2 rounded-xl text-white font-semibold transition"
              >
                Sign In
              </NavLink>
            )}
          </div>
        </header>

        {apiError && (
          <div className="bg-amber-950/60 border-b border-amber-500/40 px-6 py-2.5 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-2">
            <span>
              ML backend unavailable ({apiError}). Render free-tier instances may take 30–60s to wake from sleep.
            </span>
            <button
              type="button"
              onClick={retryBackend}
              disabled={apiLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${apiLoading ? 'animate-spin' : ''}`} />
              {apiLoading ? 'Connecting...' : 'Retry Connection'}
            </button>
          </div>
        )}

        {firestoreError && (
          <div className="bg-rose-950/50 border-b border-rose-500/35 px-6 py-2 text-xs text-rose-200">
            Cloud Sync Notice: {firestoreError}
          </div>
        )}

        <main className="flex-1 p-4 lg:p-8 science-grid overflow-y-auto">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
