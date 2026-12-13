import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ResearchProvider } from './context/ResearchContext';
import { ThemeProvider } from './context/ThemeContext';
import LandingPage from './pages/LandingPage';

// Route-level code splitting to keep initial bundle lean
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const PredictionPage = lazy(() => import('./pages/PredictionPage'));
const ResultsPage = lazy(() => import('./pages/ResultsPage'));
const VisualizationPage = lazy(() => import('./pages/VisualizationPage'));
const ComparisonPage = lazy(() => import('./pages/ComparisonPage'));
const DrugManagementPage = lazy(() => import('./pages/DrugManagementPage'));
const PolymerManagementPage = lazy(() => import('./pages/PolymerManagementPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));

function PageFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="px-5 py-3 rounded-xl pd-glass text-xs text-cyan-300 font-medium">
        Loading scientific workspace...
      </div>
    </div>
  );
}

function WorkspaceRoute({ children, allowGuest = false }) {
  const { user, loading, isFirebaseConfigured, guestMode } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#050B18] flex items-center justify-center text-cyan-300 text-sm">
        Verifying researcher session...
      </div>
    );
  }
  if (user) {
    return children;
  }
  if (allowGuest && guestMode) {
    return children;
  }
  if (!import.meta.env.PROD && !isFirebaseConfigured && allowGuest) {
    return children;
  }
  return <Navigate to="/login" replace />;
}

function AdminRoute({ children }) {
  const { isAdmin, loading } = useAuth();
  if (loading) {
    return <PageFallback />;
  }
  if (!isAdmin) {
    return (
      <div className="p-8 rounded-2xl pd-glass border border-rose-500/35 text-center space-y-3 max-w-lg mx-auto mt-8">
        <div className="text-xs uppercase tracking-wider text-rose-400 font-semibold">403 Forbidden</div>
        <h1 className="text-xl font-bold text-white">Administrator Access Required</h1>
        <p className="text-sm text-slate-400">
          This workspace view is restricted to verified administrators. Ordinary researcher accounts cannot view or modify user roles.
        </p>
      </div>
    );
  }
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ResearchProvider>
          <BrowserRouter>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                <Route
                  element={
                    <WorkspaceRoute allowGuest>
                      <AppLayout />
                    </WorkspaceRoute>
                  }
                >
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/predict" element={<PredictionPage />} />
                  <Route path="/results" element={<ResultsPage />} />
                  <Route path="/results/:id" element={<ResultsPage />} />
                  <Route path="/visualize" element={<VisualizationPage />} />

                  {/* Authenticated Researcher Routes */}
                  <Route
                    path="/compare"
                    element={
                      <WorkspaceRoute>
                        <ComparisonPage />
                      </WorkspaceRoute>
                    }
                  />
                  <Route
                    path="/drugs"
                    element={
                      <WorkspaceRoute>
                        <DrugManagementPage />
                      </WorkspaceRoute>
                    }
                  />
                  <Route
                    path="/polymers"
                    element={
                      <WorkspaceRoute>
                        <PolymerManagementPage />
                      </WorkspaceRoute>
                    }
                  />
                  <Route
                    path="/history"
                    element={
                      <WorkspaceRoute>
                        <HistoryPage />
                      </WorkspaceRoute>
                    }
                  />
                  <Route
                    path="/reports"
                    element={
                      <WorkspaceRoute>
                        <ReportsPage />
                      </WorkspaceRoute>
                    }
                  />
                  <Route
                    path="/profile"
                    element={
                      <WorkspaceRoute>
                        <ProfilePage />
                      </WorkspaceRoute>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <WorkspaceRoute>
                        <AdminRoute>
                          <AdminDashboardPage />
                        </AdminRoute>
                      </WorkspaceRoute>
                    }
                  />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </ResearchProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
