import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/protected-route';
import { RoleRoute } from './components/auth/role-route';
import { AppShell } from './components/layout/app-shell';
import { ToastProvider } from './components/ui';
import { AuthProvider } from './features/auth/auth-context';
import { ThemeProvider } from './hooks/use-theme';
import { MockStoreProvider } from './mocks/mock-data';
import { AlertsPage } from './pages/alerts-page';
import { BudgetsPage } from './pages/budgets-page';
import { CostsPage } from './pages/costs-page';
import { LandingPage } from './pages/landing-page';
import { LoginPage } from './pages/login-page';
import { NotFoundPage } from './pages/not-found-page';
import { OverviewPage } from './pages/overview-page';
import { ProjectsPage } from './pages/projects-page';
import { RegisterPage } from './pages/register-page';
import { ReportsPage } from './pages/reports-page';
import { SavingsPage } from './pages/savings-page';
import { SettingsPage } from './pages/settings-page';
import { StyleguidePage } from './pages/styleguide-page';
import { TeamPage } from './pages/team-page';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <MockStoreProvider>
            <BrowserRouter>
              <AuthProvider>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />

                  <Route element={<ProtectedRoute />}>
                    <Route path="/app" element={<AppShell />}>
                      <Route index element={<Navigate to="/app/overview" replace />} />
                      <Route path="overview" element={<OverviewPage />} />
                      <Route path="costs" element={<CostsPage />} />
                      <Route path="projects" element={<ProjectsPage />} />
                      <Route path="budgets" element={<BudgetsPage />} />
                      <Route path="alerts" element={<AlertsPage />} />
                      <Route path="savings" element={<SavingsPage />} />
                      <Route path="reports" element={<ReportsPage />} />
                      <Route element={<RoleRoute roles={['admin']} />}>
                        <Route path="team" element={<TeamPage />} />
                      </Route>
                      <Route path="settings" element={<SettingsPage />} />
                    </Route>
                  </Route>

                  {import.meta.env.DEV && <Route path="/styleguide" element={<StyleguidePage />} />}
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </AuthProvider>
            </BrowserRouter>
          </MockStoreProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
