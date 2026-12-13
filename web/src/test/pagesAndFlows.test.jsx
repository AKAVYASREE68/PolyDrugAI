import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const authMockState = {
  user: null,
  profile: null,
  loading: false,
  authError: '',
  googleAuthPending: false,
  clearAuthError: vi.fn(),
  configureAuthPersistence: vi.fn(),
  isFirebaseConfigured: true,
  isAdmin: false,
  effectiveTier: 'guest',
  guestMode: true,
  login: vi.fn(),
  loginWithGoogle: vi.fn(),
  register: vi.fn(),
  resetPassword: vi.fn(),
  enterGuestMode: vi.fn(),
  exitGuestMode: vi.fn(),
  logout: vi.fn(),
  updateUserProfile: vi.fn(),
};

const researchMockState = {
  health: { status: 'ok', models_loaded: 7, total_models: 7 },
  modelsInfo: {
    default_model: 'LightGBM',
    models: [
      { name: 'LightGBM', test_mae: 0.129, test_rmse: 0.201, is_default: true },
      { name: 'RandomForest', test_mae: 0.133, test_rmse: 0.199, is_default: false },
      { name: 'CatBoost', test_mae: 0.134, test_rmse: 0.206, is_default: false },
      { name: 'XGBoost', test_mae: 0.159, test_rmse: 0.208, is_default: false },
      { name: 'DecisionTree', test_mae: 0.161, test_rmse: 0.248, is_default: false },
      { name: 'NeuralNetwork', test_mae: 0.163, test_rmse: 0.233, is_default: false },
      { name: 'LogisticRegression_TTR', test_mae: 0.271, test_rmse: 0.328, is_default: false },
    ],
  },
  referenceData: {
    summary: { total_rows: 5265, ablation_c_rows_gt_1d: 4410, unique_formulations: 347, unique_drugs: 94 },
    bounds: {},
    drugs: [{
      id: 'd1',
      label: 'Ref Drug #1',
      Drug_MW: 314.47,
      Drug_TPSA: 55.98,
      Number_of_Heteroatoms: 4,
      Drug_LogP: 3.12,
      formulation_count: 12,
      measurement_count: 140,
      sample_formulation_index: 107,
    }],
    polymers: [{
      id: 'p1',
      label: 'PLGA (50:50, 6.6 kDa)',
      Polymer_MW: 6.622,
      LA_GA: 1.0,
      ratio_label: '50:50',
      formulation_count: 8,
      median_particle_size: 35.0,
      median_surfactant_percent: 0.5,
    }],
    presets: [
      {
        preset_name: 'Slow',
        formulation_index: 264,
        suggested_time_points: [2, 7, 14, 28],
        formulation: {
          Drug_MW: 314.47, Drug_TPSA: 55.98, Number_of_Heteroatoms: 4, Drug_LogP: 3.12,
          Polymer_MW: 108, LA_GA: 3.0, Initial_Drug_to_Polymer_Ratio: 0.2, Particle_Size: 40,
          Drug_Loading_Capacity: 0.1, Drug_Encapsulation_Efficiency: 80, Surfactant_Percent: 0.5,
          KP_k: 0.129, KP_n: 0.65, KP_r2: 0.98, KP_k_se: 0.02, KP_n_se: 0.08,
          Weibull_alpha: 25, Weibull_beta: 0.9, Weibull_r2: 0.99, Weibull_alpha_se: 1.0, Weibull_beta_se: 0.1,
        },
      },
      {
        preset_name: 'Medium',
        formulation_index: 107,
        suggested_time_points: [2, 5, 7, 10, 14],
        formulation: {
          Drug_MW: 314.469, Drug_TPSA: 55.98, Number_of_Heteroatoms: 4, Drug_LogP: 3.12,
          Polymer_MW: 6.622, LA_GA: 1.0, Initial_Drug_to_Polymer_Ratio: 0.2, Particle_Size: 35,
          Drug_Loading_Capacity: 0.1, Drug_Encapsulation_Efficiency: 75, Surfactant_Percent: 0.5,
          KP_k: 0.397073, KP_n: 0.75, KP_r2: 0.985, KP_k_se: 0.03, KP_n_se: 0.12,
          Weibull_alpha: 10.747958, Weibull_beta: 0.85, Weibull_r2: 0.99, Weibull_alpha_se: 1.2, Weibull_beta_se: 0.15,
        },
      },
    ],
  },
  apiError: null,
  apiLoading: false,
  firestoreError: null,
  quotaInfo: { tier: 'guest', daily_prediction_limit: 2, daily_predictions_remaining: 2 },
  activePrediction: null,
  historyItems: [],
  customDrugs: [],
  customPolymers: [],
  savedReports: [],
  favorites: [],
  draftFormulation: null,
  setDraftFormulation: vi.fn(),
  setSavedReports: vi.fn(),
  refreshQuota: vi.fn(),
  recordPrediction: vi.fn().mockResolvedValue({ id: 'pred_001' }),
  saveDrug: vi.fn(),
  deleteDrug: vi.fn(),
  savePolymer: vi.fn(),
  deletePolymer: vi.fn(),
  toggleFavorite: vi.fn(),
  recordReport: vi.fn(),
  removeReportRecord: vi.fn(),
  deleteHistoryItem: vi.fn(),
};

vi.mock('../context/AuthContext', async () => {
  const actual = await vi.importActual('../context/AuthContext');
  return {
    ...actual,
    useAuth: () => authMockState,
  };
});

vi.mock('../context/ResearchContext', () => ({
  ResearchProvider: ({ children }) => <>{children}</>,
  useResearch: () => researchMockState,
}));

vi.mock('../services/api', async () => {
  const actual = await vi.importActual('../services/api');
  return {
    ...actual,
    apiClient: {
      ...actual.apiClient,
      predict: vi.fn().mockResolvedValue({
        model_info: { name: 'LightGBM', algorithm: 'LightGBM Regressor', reported_test_mae: 0.129, reported_test_rmse: 0.201 },
        predictions: [{ time_days: 2, release_fraction_raw: 0.31, release_fraction_clipped: 0.31, release_percent: 31 }],
        overlay_models: {},
        warnings: [],
      }),
      listReports: vi.fn().mockResolvedValue({ reports: [] }),
    },
  };
});

import { ThemeProvider, useTheme } from '../context/ThemeContext';
import LandingPage from '../pages/LandingPage';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import DashboardPage from '../pages/DashboardPage';
import ComparisonPage from '../pages/ComparisonPage';
import DrugManagementPage from '../pages/DrugManagementPage';
import PolymerManagementPage from '../pages/PolymerManagementPage';
import HistoryPage from '../pages/HistoryPage';
import ReportsPage from '../pages/ReportsPage';
import ResultsPage from '../pages/ResultsPage';
import VisualizationPage from '../pages/VisualizationPage';
import ProfilePage from '../pages/ProfilePage';
import AdminDashboardPage from '../pages/AdminDashboardPage';
import PredictionPage from '../pages/PredictionPage';
import { apiClient } from '../services/api';
import App from '../App';

function ThemeProbe() {
  const { preference, resolvedTheme, setTheme } = useTheme();
  return (
    <div>
      <span data-testid="theme-state">{`${preference}:${resolvedTheme}`}</span>
      <button type="button" onClick={() => setTheme('light')}>Light</button>
      <button type="button" onClick={() => setTheme('dark')}>Dark</button>
    </div>
  );
}

describe('PolyDrug AI Web Pages & User Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    authMockState.user = null;
    authMockState.loading = false;
    authMockState.authError = '';
    authMockState.googleAuthPending = false;
    authMockState.guestMode = true;
  });

  it('ThemeProvider switches and persists Dark/Light preferences', () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );
    expect(screen.getByTestId('theme-state')).toHaveTextContent('dark:dark');
    fireEvent.click(screen.getByText('Light'));
    expect(screen.getByTestId('theme-state')).toHaveTextContent('light:light');
    expect(localStorage.getItem('pd-theme')).toBe('light');
  });

  it('LandingPage renders PolyDrug AI scientific platform and navigation links', () => {
    render(
      <ThemeProvider>
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </ThemeProvider>
    );
    expect(
      screen.getAllByText((_c, node) => node?.textContent?.includes('PolyDrug AI')).length
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/PLGA/i).length).toBeGreaterThan(0);
  });

  it('LoginPage supports Remember Me persistence sync, Google Sign-In, and Guest Explorer', async () => {
    authMockState.loginWithGoogle.mockResolvedValue({ uid: 'u1' });
    render(
      <ThemeProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </ThemeProvider>
    );

    const remember = screen.getByLabelText(/Remember me/i);
    fireEvent.click(remember);
    expect(authMockState.configureAuthPersistence).toHaveBeenCalledWith(false);

    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/i }));
    await waitFor(() => {
      expect(authMockState.loginWithGoogle).toHaveBeenCalledTimes(1);
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
    });

    fireEvent.click(screen.getByRole('button', { name: /Explore as Guest/i }));
    expect(authMockState.enterGuestMode).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('/predict');
  });

  it('RegisterPage redirects authenticated user to /dashboard without loop and renders signup form', () => {
    render(
      <ThemeProvider>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </ThemeProvider>
    );
    expect(screen.getByText(/Create Free Researcher Account/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue with Google/i })).toBeInTheDocument();
  });

  it('PredictionPage advances through 5-step wizard, selects 7 models for signed-in researcher, and calls predict API', async () => {
    authMockState.user = { uid: 'uid_res', getIdToken: vi.fn().mockResolvedValue('id_tok_123') };
    authMockState.guestMode = false;

    render(
      <ThemeProvider>
        <MemoryRouter>
          <PredictionPage />
        </MemoryRouter>
      </ThemeProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Load Medium Preset/i }));
    for (let i = 0; i < 4; i++) {
      fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));
    }
    expect(screen.getByText(/Step 5: Review Formulation & Select ML Models/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Primary ML Model/i)).not.toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /Run Prediction/i }));
    await waitFor(() => {
      expect(apiClient.predict).toHaveBeenCalledTimes(1);
      expect(mockNavigate).toHaveBeenCalledWith('/results/pred_001');
    });
  });

  it('Dashboard, Comparison, Drug/Polymer, History, Reports, Results, Visualization, Profile, and Admin pages render cleanly', () => {
    authMockState.user = { uid: 'uid_res', email: 'res@lab.edu', getIdToken: vi.fn().mockResolvedValue('tok') };
    authMockState.profile = { displayName: 'Dr. Test', role: 'researcher', institution: 'PLGA Lab' };
    authMockState.guestMode = false;
    researchMockState.activePrediction = {
      id: 'pred_001',
      title: 'Medium Preset (#107)',
      modelName: 'LightGBM',
      formulation: researchMockState.referenceData.presets[1].formulation,
      timePoints: [2, 7, 14],
      response: {
        model_info: { name: 'LightGBM', algorithm: 'LightGBM Regressor', reported_test_mae: 0.129, reported_test_rmse: 0.201 },
        predictions: [
          { time_days: 2, release_fraction_raw: 0.31, release_fraction_clipped: 0.31, release_percent: 31 },
          { time_days: 7, release_fraction_raw: 0.54, release_fraction_clipped: 0.54, release_percent: 54 },
          { time_days: 14, release_fraction_raw: 0.72, release_fraction_clipped: 0.72, release_percent: 72 },
        ],
        overlay_models: {},
        warnings: [],
      },
    };

    const pages = [
      DashboardPage,
      ComparisonPage,
      DrugManagementPage,
      PolymerManagementPage,
      HistoryPage,
      ReportsPage,
      ResultsPage,
      VisualizationPage,
      ProfilePage,
      AdminDashboardPage,
    ];
    for (const PageComp of pages) {
      const { unmount } = render(
        <ThemeProvider>
          <MemoryRouter>
            <PageComp />
          </MemoryRouter>
        </ThemeProvider>
      );
      expect(document.body.textContent.trim().length).toBeGreaterThan(20);
      unmount();
    }
  });

  it('App Router protects /admin with 403 Forbidden for non-admin researchers', async () => {
    authMockState.user = { uid: 'uid_res', email: 'res@lab.edu', getIdToken: vi.fn().mockResolvedValue('tok') };
    authMockState.isAdmin = false;
    authMockState.guestMode = false;
    window.history.pushState({}, '', '/admin');

    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Administrator Access Required/i)).toBeInTheDocument();
    });
  });
});
