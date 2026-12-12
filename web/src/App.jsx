import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ResearchProvider } from './context/ResearchContext';
import AdminDashboardPage from './pages/AdminDashboardPage';
import ComparisonPage from './pages/ComparisonPage';
import DashboardPage from './pages/DashboardPage';
import DrugManagementPage from './pages/DrugManagementPage';
import HistoryPage from './pages/HistoryPage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import PolymerManagementPage from './pages/PolymerManagementPage';
import PredictionPage from './pages/PredictionPage';
import ProfilePage from './pages/ProfilePage';
import RegisterPage from './pages/RegisterPage';
import ReportsPage from './pages/ReportsPage';
import ResultsPage from './pages/ResultsPage';
import VisualizationPage from './pages/VisualizationPage';

function ProtectedRoute({ children }) {
  const { user, loading, isFirebaseConfigured } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#050B18] flex items-center justify-center text-cyan-300 text-sm">
        Verifying researcher session...
      </div>
    );
  }
  if (isFirebaseConfigured && !user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <ResearchProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/drugs" element={<DrugManagementPage />} />
              <Route path="/polymers" element={<PolymerManagementPage />} />
              <Route path="/predict" element={<PredictionPage />} />
              <Route path="/results" element={<ResultsPage />} />
              <Route path="/results/:id" element={<ResultsPage />} />
              <Route path="/visualize" element={<VisualizationPage />} />
              <Route path="/compare" element={<ComparisonPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ResearchProvider>
    </AuthProvider>
  );
}
